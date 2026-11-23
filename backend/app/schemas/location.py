from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict


class LocationPingCreate(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=100, description="Unique identifier for user/vehicle/courier")
    latitude: float = Field(..., ge=-90.0, le=90.0, description="GPS Latitude in decimal degrees")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="GPS Longitude in decimal degrees")
    speed: Optional[float] = Field(None, ge=0.0, description="Speed in meters per second")
    heading: Optional[float] = Field(None, ge=0.0, le=360.0, description="Heading in degrees (0-360)")


class LocationPingResponse(BaseModel):
    id: int
    user_id: str
    latitude: float
    longitude: float
    speed: Optional[float] = None
    heading: Optional[float] = None
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)


class LocationGeoJSONFeature(BaseModel):
    type: str = "Feature"
    geometry: Dict[str, Any]
    properties: Dict[str, Any]


class LocationGeoJSONCollection(BaseModel):
    type: str = "FeatureCollection"
    features: List[LocationGeoJSONFeature]


class HealthResponse(BaseModel):
    status: str
    version: str
    environment: str
    database: str
    postgis: str
    timestamp: datetime
