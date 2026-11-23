# BloodChain: Production-Ready Real-Time Geospatial PWA

A high-performance, real-time geospatial Progressive Web App (PWA) monorepo designed for emergency logistics, organ/blood delivery courier tracking, and rapid medical response.

---

## 🏗️ Architecture & Technology Stack

| Layer | Technologies | Description |
| :--- | :--- | :--- |
| **Frontend** | **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS** | Production PWA with dynamic client-side rendering, responsive HUD design. |
| **Mapping & GIS** | **Leaflet**, **React-Leaflet**, **OpenStreetMap** | Interactive vector map with custom pulse DivIcons, heading indicators, and polyline breadcrumbs. SSR-safe (`ssr: false`). |
| **PWA Engine** | **`@ducanh2912/next-pwa`**, **Web App Manifest** | Full offline caching, service worker lifecycle, mobile install prompt, and theme metadata. |
| **Real-Time Layer** | **Socket.IO (Client & Server)** | Sub-second bidirectional geospatial coordinate streaming and broadcast. |
| **Backend API** | **FastAPI**, **ASGI**, **python-socketio** | Asynchronous REST + WebSocket server mounted on a single port (`8000`). |
| **ORM & Migrations**| **SQLAlchemy 2.0 (Async)**, **AsyncPG**, **Alembic** | Fully non-blocking database queries and versioned migrations. |
| **Spatial Database** | **PostgreSQL 16** with **PostGIS 3.4** | Spatial indexing (`SP-GiST`/`GIST`), WGS 84 (`SRID 4326`) Point geometry. |
| **Infrastructure** | **Docker Compose** | Multi-container setup with healthchecks, isolated bridge network, and persistent storage. |

---

## 📁 Monorepo Structure

```text
bloodchain/
├── docker-compose.yml              # Multi-container orchestration (PostGIS, Backend, Frontend)
├── .env.example                    # Global environment variables template
├── .env                            # Active environment file
├── README.md                       # Architecture & operations documentation
├── backend/
│   ├── Dockerfile                  # Python 3.11 slim container with GEOS/GDAL/PostGIS dependencies
│   ├── requirements.txt            # FastAPI, AsyncPG, GeoAlchemy2, Alembic, Socket.IO
│   ├── alembic.ini                 # Database migrations configuration
│   ├── alembic/
│   │   ├── env.py                  # Async SQLAlchemy migration engine
│   │   └── versions/               # 0001_initial_postgis_location_pings.py
│   └── app/
│       ├── main.py                 # FastAPI + Socket.IO ASGI app integration
│       ├── core/
│       │   ├── config.py           # Pydantic Settings & CORS resolver
│       │   └── database.py         # Async engine, sessionmaker, and PostGIS initializer
│       ├── models/
│       │   └── location.py         # LocationPing model with GeoAlchemy2 Geometry Point
│       ├── schemas/
│       │   └── location.py         # Pydantic schemas (REST & GeoJSON FeatureCollection)
│       ├── api/
│       │   └── endpoints/
│       │       ├── health.py       # Healthcheck verifying DB & PostGIS extension
│       │       └── locations.py    # REST CRUD + Socket broadcast
│       └── socket/
│           └── server.py           # Socket.IO event handlers (update_location, broadcast)
└── frontend/
    ├── Dockerfile                  # Node.js 20 Alpine container
    ├── package.json                # Next.js, React-Leaflet, Socket.IO Client, Tailwind
    ├── next.config.mjs             # Next.js configuration wrapped with @ducanh2912/next-pwa
    ├── tailwind.config.ts          # Tailwind CSS theme configuration
    ├── public/
    │   ├── manifest.json           # PWA Web App Manifest
    │   ├── favicon.ico
    │   └── icons/                  # 192x192, 512x512, maskable, and SVG icons
    └── src/
        ├── types/                  # TypeScript interfaces (LocationPing, HealthStatus)
        ├── lib/
        │   └── leaflet-fix.ts      # Fixes Leaflet asset path resolution & custom DivIcon generator
        ├── hooks/
        │   └── useSocket.ts        # Real-time Socket.IO hook + GPS Watcher & Route Simulator
        ├── components/
        │   └── MapComponent.tsx    # Leaflet map with OpenStreetMap tiles & dynamic markers
        └── app/
            ├── layout.tsx          # Root layout with PWA Viewport & Theme metadata
            ├── globals.css         # Leaflet CSS imports & custom animations
            └── page.tsx            # Main tracking dashboard (SSR-safe dynamic import)
```

---

## 🚀 Quickstart with Docker Compose

To spin up the entire stack (PostGIS Database + FastAPI Backend + Next.js Frontend) in a single command:

```bash
# 1. Clone or navigate to the repository
cd BloodChain

# 2. Copy environment variables
cp .env.example .env

# 3. Spin up all containers in attached or detached mode
docker compose up --build
```

- **Frontend (PWA & Map):** [http://localhost:3000](http://localhost:3000)
- **Backend API & Swagger Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **API Health Check:** [http://localhost:8000/api/health](http://localhost:8000/api/health)
- **PostGIS Database:** `localhost:5432` (`bloodchain` / `bloodchain_secret`)

---

## 💻 Local Development Setup (Concurrent Execution)

If you prefer running services directly on your host machine while keeping PostgreSQL in Docker:

### Step 1: Start PostGIS Database
```bash
docker compose up -d db
```

Verify PostGIS is healthy:
```bash
docker compose ps
```

---

### Step 2: Backend Setup (Python FastAPI + Socket.IO)

```bash
cd backend

# Create and activate virtual environment
# Windows (PowerShell):
python -m venv venv
.\venv\Scripts\Activate.ps1

# Linux / macOS:
# python3 -m venv venv
# source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run database migrations
alembic upgrade head

# Start FastAPI + Socket.IO development server on port 8000
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

---

### Step 3: Frontend Setup (Next.js PWA + Leaflet)

Open a new terminal tab:

```bash
cd frontend

# Install Node dependencies
npm install

# Start Next.js development server on port 3000
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📡 Real-Time Socket.IO Protocol & REST Endpoints

### 1. WebSocket / Socket.IO Events

| Event Name | Direction | Payload Schema | Description |
| :--- | :--- | :--- | :--- |
| `connect` | Client ➔ Server | `{ auth: { user_id: string } }` | Authenticates and establishes real-time connection. |
| `update_location` | Client ➔ Server | `{ user_id: string, latitude: float, longitude: float, speed?: float, heading?: float }` | Ingests a new GPS coordinate, stores it in PostGIS, and broadcasts. |
| `location_updated` | Server ➔ Clients | `{ id: int, user_id: string, latitude: float, longitude: float, speed: float, heading: float, timestamp: string }` | Broadcasted in real-time to all connected devices on map. |
| `request_active_users` | Client ➔ Server | `None` | Requests latest cached positions for all active couriers. |
| `active_users` | Server ➔ Client | `{ users: LocationPing[] }` | Emitted upon client connect to seed the initial map view. |
| `user_disconnected`| Server ➔ Clients | `{ sid: string, user_id: string, timestamp: string }` | Notifies map that a courier went offline. |

### 2. REST Endpoints

- **`GET /api/health`**: Tests database connection and returns active PostGIS version.
- **`GET /api/locations?limit=50&format=json`**: Returns latest location pings as JSON.
- **`GET /api/locations?limit=50&format=geojson`**: Returns RFC 7946 compliant GeoJSON `FeatureCollection`.
- **`POST /api/locations`**: Records a location ping via HTTP and broadcasts to Socket.IO clients.

---

## 📱 PWA & Geospatial Testing Guide

1. **Installable PWA Verification:**
   - Open [http://localhost:3000](http://localhost:3000) in Chrome, Edge, or mobile Safari.
   - Look for the **"Install App"** button in the header or the browser install icon in the URL bar.
   - The app runs in full-screen standalone mode with native splash screen and offline capabilities.
2. **GPS Simulation vs. Real GPS:**
   - Click **"Simulate Route"** to launch an emergency courier vehicle moving through waypoints with real-time speed, heading calculation, and breadcrumb trails.
   - Click **"Real Device GPS"** on your smartphone/laptop to broadcast your real physical coordinates using HTML5 `navigator.geolocation.watchPosition`.
   - Open multiple browser tabs (or test across phone and laptop) to watch multi-agent markers update simultaneously without lag.
3. **CORS & SSR Safety:**
   - Both WebSocket connections and REST endpoints are configured with CORS headers matching frontend ports (`http://localhost:3000`, `http://127.0.0.1:3000`).
   - Dynamic imports with `{ ssr: false }` prevent Next.js server-side Leaflet `window is not defined` runtime errors.
