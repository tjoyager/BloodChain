"""0001_initial_postgis_location_pings

Revision ID: 0001_initial
Revises: 
Create Date: 2026-11-22 00:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
import geoalchemy2

# revision identifiers, used by Alembic.
revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Ensure PostGIS extension is installed
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis;")

    # Create location_pings table with PostGIS geometry
    op.create_table(
        "location_pings",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.String(length=100), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column(
            "geom",
            geoalchemy2.types.Geometry(
                geometry_type="POINT",
                srid=4326,
                spatial_index=True,
                from_text="ST_GeomFromEWKT",
                name="geometry",
            ),
            nullable=True,
        ),
        sa.Column("speed", sa.Float(), nullable=True, comment="Speed in meters per second"),
        sa.Column("heading", sa.Float(), nullable=True, comment="Compass heading in degrees"),
        sa.Column(
            "timestamp",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index(
        op.f("ix_location_pings_id"),
        "location_pings",
        ["id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_location_pings_user_id"),
        "location_pings",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_location_pings_timestamp"),
        "location_pings",
        ["timestamp"],
        unique=False,
    )
    op.create_index(
        "idx_location_pings_user_time",
        "location_pings",
        ["user_id", "timestamp"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("idx_location_pings_user_time", table_name="location_pings")
    op.drop_index(op.f("ix_location_pings_timestamp"), table_name="location_pings")
    op.drop_index(op.f("ix_location_pings_user_id"), table_name="location_pings")
    op.drop_index(op.f("ix_location_pings_id"), table_name="location_pings")
    op.drop_table("location_pings")
