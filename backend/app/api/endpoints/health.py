from datetime import datetime, timezone
import logging
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.core.config import settings
from app.core.database import get_db
from app.schemas.location import HealthResponse

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health_check(db: AsyncSession = Depends(get_db)):
    """Health check endpoint verifying FastAPI, Database, and PostGIS availability."""
    db_status = "connected"
    postgis_version = "not_installed"

    try:
        # Check PostGIS extension version
        result = await db.execute(text("SELECT PostGIS_Full_Version();"))
        row = result.scalar()
        if row:
            postgis_version = row.split(" ")[0] if " " in str(row) else str(row)
        else:
            postgis_version = "enabled"
    except Exception as e:
        logger.warning(f"PostGIS check encountered: {e}")
        try:
            # Fallback simple ping
            await db.execute(text("SELECT 1;"))
            db_status = "connected (standard postgres)"
            postgis_version = "unavailable"
        except Exception as db_err:
            logger.error(f"Database connection failed: {db_err}")
            db_status = f"error: {str(db_err)}"
            postgis_version = "error"

    return HealthResponse(
        status="healthy" if "error" not in db_status else "degraded",
        version=settings.VERSION,
        environment=settings.ENVIRONMENT,
        database=db_status,
        postgis=postgis_version,
        timestamp=datetime.now(timezone.utc),
    )
