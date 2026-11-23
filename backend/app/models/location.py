from datetime import datetime
from typing import Optional
from sqlalchemy import Column, Integer, String, Float, DateTime, func, Index
from geoalchemy2 import Geometry
from app.core.database import Base


class LocationPing(Base):
    __tablename__ = "location_pings"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(String(100), index=True, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    # PostGIS Point geometry: SRID 4326 (WGS 84 GPS standard coordinates)
    geom = Column(
        Geometry(geometry_type="POINT", srid=4326, spatial_index=True),
        nullable=True,
    )
    speed = Column(Float, nullable=True, comment="Speed in meters per second")
    heading = Column(Float, nullable=True, comment="Compass heading in degrees")
    timestamp = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True,
    )

    __table_args__ = (
        Index("idx_location_pings_user_time", "user_id", "timestamp"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "speed": self.speed,
            "heading": self.heading,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }
