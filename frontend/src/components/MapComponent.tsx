"use client";

import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";
import { LocationPing } from "@/types";
import { fixLeafletIconPaths, createCustomMarkerIcon } from "@/lib/leaflet-fix";

interface MapComponentProps {
  locations: Record<string, LocationPing>;
  trails?: Record<string, [number, number][]>;
  currentUserId?: string;
  selectedUserId?: string | null;
  onSelectUser?: (userId: string) => void;
  defaultCenter?: [number, number];
  defaultZoom?: number;
}

// Controller component to smoothly pan/fly to selected courier
function MapViewController({
  targetCenter,
}: {
  targetCenter?: [number, number] | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (targetCenter && targetCenter[0] && targetCenter[1]) {
      map.flyTo(targetCenter, Math.max(map.getZoom(), 14), {
        animate: true,
        duration: 1.2,
      });
    }
  }, [targetCenter, map]);

  return null;
}

export default function MapComponent({
  locations,
  trails = {},
  currentUserId = "courier-alpha",
  selectedUserId,
  onSelectUser,
  defaultCenter = [40.785091, -73.968285],
  defaultZoom = 13,
}: MapComponentProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    fixLeafletIconPaths();
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="w-full h-full min-h-[500px] flex items-center justify-center bg-slate-900 border border-slate-800 rounded-xl">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Initializing Geospatial Radar Map...</p>
        </div>
      </div>
    );
  }

  const activePings = Object.values(locations);
  const selectedPing = selectedUserId ? locations[selectedUserId] : null;
  const targetCenter: [number, number] | null = selectedPing
    ? [selectedPing.latitude, selectedPing.longitude]
    : activePings.length > 0
    ? [activePings[0].latitude, activePings[0].longitude]
    : defaultCenter;

  return (
    <div className="w-full h-full min-h-[500px] relative rounded-xl overflow-hidden border border-slate-800 shadow-2xl">
      <MapContainer
        center={defaultCenter}
        zoom={defaultZoom}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <MapViewController targetCenter={targetCenter} />

        {/* OpenStreetMap Tile Layer */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {/* Historical Breadcrumb Trails */}
        {Object.entries(trails).map(([userId, points]) => {
          if (!points || points.length < 2) return null;
          const isCurrent = userId === currentUserId;
          return (
            <Polyline
              key={`trail-${userId}`}
              positions={points}
              pathOptions={{
                color: isCurrent ? "#0ea5e9" : "#e11d48",
                weight: 4,
                opacity: 0.6,
                dashArray: "4 6",
              }}
            />
          );
        })}

        {/* Live Courier / User Markers */}
        {activePings.map((ping) => {
          const isCurrent = ping.user_id === currentUserId;
          const customIcon = createCustomMarkerIcon({
            userId: ping.user_id,
            isCurrentUser: isCurrent,
            heading: ping.heading,
            speed: ping.speed,
          });

          return (
            <Marker
              key={ping.user_id}
              position={[ping.latitude, ping.longitude]}
              icon={customIcon}
              eventHandlers={{
                click: () => onSelectUser && onSelectUser(ping.user_id),
              }}
            >
              <Popup className="bloodchain-popup">
                <div className="p-2 space-y-2 min-w-[200px] text-xs">
                  <div className="flex items-center justify-between border-b border-slate-700 pb-1.5">
                    <span className="font-bold text-rose-400 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      {ping.user_id}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 font-mono">
                      {isCurrent ? "Self (Device)" : "Courier"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-slate-300">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Latitude</span>
                      <span className="font-mono font-medium">{ping.latitude.toFixed(6)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Longitude</span>
                      <span className="font-mono font-medium">{ping.longitude.toFixed(6)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-slate-300 pt-1 border-t border-slate-800">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Speed</span>
                      <span className="font-medium text-emerald-300">
                        {ping.speed !== null && ping.speed !== undefined
                          ? `${(ping.speed * 3.6).toFixed(1)} km/h`
                          : "0.0 km/h"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Heading</span>
                      <span className="font-medium text-sky-300">
                        {ping.heading !== null && ping.heading !== undefined
                          ? `${Math.round(ping.heading)}°`
                          : "N/A"}
                      </span>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
                    Last ping: {new Date(ping.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
