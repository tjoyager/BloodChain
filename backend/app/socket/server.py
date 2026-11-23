import logging
from datetime import datetime, timezone
from typing import Dict, Any, Optional
import socketio
from geoalchemy2.elements import WKTElement
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.location import LocationPing

logger = logging.getLogger("bloodchain.socketio")

# Initialize Socket.IO Async Server (ASGI mode)
sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins=settings.cors_origins_list,
    logger=False,
    engineio_logger=False,
)

# In-memory tracking of active sessions
# sid -> { "user_id": str, "last_location": dict, "connected_at": str }
active_connections: Dict[str, Dict[str, Any]] = {}


@sio.event
async def connect(sid: str, environ: Dict[str, Any], auth: Optional[Dict[str, Any]] = None):
    """Client connection event handler."""
    user_id = (auth or {}).get("user_id") if isinstance(auth, dict) else None
    logger.info(f"Socket.IO client connected: sid={sid}, user_id={user_id}")
    active_connections[sid] = {
        "user_id": user_id or f"anonymous_{sid[:6]}",
        "connected_at": datetime.now(timezone.utc).isoformat(),
        "last_location": None,
    }
    await sio.emit(
        "connected",
        {
            "sid": sid,
            "user_id": active_connections[sid]["user_id"],
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "message": "Connected to BloodChain real-time geospatial server",
        },
        to=sid,
    )


@sio.event
async def disconnect(sid: str):
    """Client disconnection event handler."""
    client_info = active_connections.pop(sid, None)
    user_id = client_info.get("user_id") if client_info else "unknown"
    logger.info(f"Socket.IO client disconnected: sid={sid}, user_id={user_id}")
    # Broadcast disconnection event so UI can mark courier/user as offline
    await sio.emit(
        "user_disconnected",
        {
            "sid": sid,
            "user_id": user_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


@sio.event
async def update_location(sid: str, data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Handle real-time incoming location ping from a client.
    Persists to PostGIS / PostgreSQL database and broadcasts to all clients.
    """
    try:
        user_id = str(data.get("user_id", active_connections.get(sid, {}).get("user_id", "unknown")))
        latitude = float(data.get("latitude"))
        longitude = float(data.get("longitude"))
        speed = float(data["speed"]) if data.get("speed") is not None else None
        heading = float(data["heading"]) if data.get("heading") is not None else None

        # Build PostGIS Point geometry (longitude latitude in WGS 84 SRID 4326)
        point_geom = WKTElement(f"POINT({longitude} {latitude})", srid=4326)

        # Save to database
        async with AsyncSessionLocal() as session:
            ping = LocationPing(
                user_id=user_id,
                latitude=latitude,
                longitude=longitude,
                geom=point_geom,
                speed=speed,
                heading=heading,
            )
            session.add(ping)
            await session.commit()
            await session.refresh(ping)

            payload = {
                "id": ping.id,
                "user_id": ping.user_id,
                "latitude": ping.latitude,
                "longitude": ping.longitude,
                "speed": ping.speed,
                "heading": ping.heading,
                "timestamp": ping.timestamp.isoformat() if ping.timestamp else datetime.now(timezone.utc).isoformat(),
            }

        # Update in-memory state
        if sid in active_connections:
            active_connections[sid]["user_id"] = user_id
            active_connections[sid]["last_location"] = payload

        # Broadcast real-time location update to all listening clients
        await sio.emit("location_updated", payload)
        logger.debug(f"Broadcast location_updated: user={user_id} lat={latitude} lng={longitude}")

        return {"status": "success", "data": payload}

    except Exception as e:
        logger.error(f"Error handling update_location from {sid}: {e}", exc_info=True)
        return {"status": "error", "message": str(e)}


@sio.event
async def request_active_users(sid: str):
    """Send all known active connected users and their latest locations."""
    active_users = [
        info["last_location"]
        for info in active_connections.values()
        if info.get("last_location") is not None
    ]
    await sio.emit("active_users", {"users": active_users}, to=sid)
