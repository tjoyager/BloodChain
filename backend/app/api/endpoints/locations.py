from typing import List, Optional, Union
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from geoalchemy2.elements import WKTElement
from app.core.database import get_db
from app.models.location import LocationPing
from app.schemas.location import (
    LocationPingCreate,
    LocationPingResponse,
    LocationGeoJSONCollection,
    LocationGeoJSONFeature,
)
from app.socket.server import sio

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/locations", response_model=Union[List[LocationPingResponse], LocationGeoJSONCollection])
async def get_locations(
    limit: int = Query(50, ge=1, le=500, description="Max number of pings to return"),
    user_id: Optional[str] = Query(None, description="Filter pings by specific user/device ID"),
    format: str = Query("json", description="Output format: 'json' or 'geojson'"),
    db: AsyncSession = Depends(get_db),
):
    """
    Retrieve recent location pings.
    Supports JSON list or RFC 7946 GeoJSON FeatureCollection format.
    """
    query = select(LocationPing).order_by(desc(LocationPing.timestamp)).limit(limit)
    if user_id:
        query = query.where(LocationPing.user_id == user_id)

    result = await db.execute(query)
    pings = result.scalars().all()

    if format == "geojson":
        features = [
            LocationGeoJSONFeature(
                type="Feature",
                geometry={
                    "type": "Point",
                    "coordinates": [ping.longitude, ping.latitude],
                },
                properties={
                    "id": ping.id,
                    "user_id": ping.user_id,
                    "speed": ping.speed,
                    "heading": ping.heading,
                    "timestamp": ping.timestamp.isoformat() if ping.timestamp else None,
                },
            )
            for ping in pings
        ]
        return LocationGeoJSONCollection(features=features)

    return [LocationPingResponse.model_validate(p) for p in pings]


@router.post("/locations", response_model=LocationPingResponse, status_code=status.HTTP_201_CREATED)
async def create_location_ping(
    payload: LocationPingCreate,
    db: AsyncSession = Depends(get_db),
):
    """
    REST endpoint to record a location ping.
    Persists to PostGIS and broadcasts to connected Socket.IO clients.
    """
    try:
        point_geom = WKTElement(f"POINT({payload.longitude} {payload.latitude})", srid=4326)
        ping = LocationPing(
            user_id=payload.user_id,
            latitude=payload.latitude,
            longitude=payload.longitude,
            geom=point_geom,
            speed=payload.speed,
            heading=payload.heading,
        )
        db.add(ping)
        await db.commit()
        await db.refresh(ping)

        # Broadcast via Socket.IO
        socket_payload = {
            "id": ping.id,
            "user_id": ping.user_id,
            "latitude": ping.latitude,
            "longitude": ping.longitude,
            "speed": ping.speed,
            "heading": ping.heading,
            "timestamp": ping.timestamp.isoformat() if ping.timestamp else datetime.now(timezone.utc).isoformat(),
        }
        await sio.emit("location_updated", socket_payload)

        return LocationPingResponse.model_validate(ping)
    except Exception as e:
        logger.error(f"Error creating location ping via REST: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record location ping: {str(e)}",
        )
