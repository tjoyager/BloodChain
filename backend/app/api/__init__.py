from fastapi import APIRouter
from app.api.endpoints import health, locations

api_router = APIRouter(prefix="/api")
api_router.include_router(health.router, tags=["Health"])
api_router.include_router(locations.router, tags=["Locations"])
