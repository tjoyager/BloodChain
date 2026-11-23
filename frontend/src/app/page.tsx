"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { useSocket } from "@/hooks/useSocket";
import { HealthStatus } from "@/types";
import {
  Radio,
  Navigation,
  Play,
  Square,
  ShieldCheck,
  Activity,
  Layers,
  MapPin,
  Download,
  AlertCircle,
  Clock,
  Compass,
} from "lucide-react";

// Dynamically import MapComponent with SSR disabled to prevent 'window is not defined'
const MapComponent = dynamic(() => import("@/components/MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[550px] flex flex-col items-center justify-center bg-slate-900/60 rounded-xl border border-slate-800">
      <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mb-3" />
      <p className="text-slate-400 font-medium text-sm animate-pulse">
        Loading OpenStreetMap & PostGIS Layers...
      </p>
    </div>
  ),
});

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function HomePage() {
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installable, setInstallable] = useState(false);

  const {
    userId,
    setUserId,
    isConnected,
    socketId,
    locations,
    trails,
    isTracking,
    isSimulating,
    error,
    startTracking,
    stopTracking,
    startSimulation,
    stopSimulation,
    emitLocation,
  } = useSocket("courier-alpha");

  // Fetch backend health status
  useEffect(() => {
    async function checkHealth() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/health`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setHealth(data);
        }
      } catch (err) {
        // Backend might still be starting
        console.warn("Health check unreachable:", err);
      }
    }

    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  // Listen for PWA install prompt
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setInstallable(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setInstallable(false);
      setDeferredPrompt(null);
    }
  };

  const handleManualPing = () => {
    // Current coordinate baseline around NYC or existing ping
    const existing = locations[userId];
    const baseLat = existing ? existing.latitude : 40.785091;
    const baseLng = existing ? existing.longitude : -73.968285;
    const deltaLat = (Math.random() - 0.5) * 0.005;
    const deltaLng = (Math.random() - 0.5) * 0.005;

    emitLocation({
      latitude: baseLat + deltaLat,
      longitude: baseLng + deltaLng,
      speed: 14.2,
      heading: Math.floor(Math.random() * 360),
    });
  };

  const activeUsersList = Object.values(locations);

  return (
    <main className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800/80 bg-slate-900/70 backdrop-blur-md sticky top-0 z-50 px-4 lg:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600 to-rose-400 flex items-center justify-center shadow-lg shadow-rose-900/30">
            <Radio className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
                BloodChain
              </h1>
              <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-full">
                PWA • PostGIS
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              Real-Time Geospatial Emergency Delivery Tracker
            </p>
          </div>
        </div>

        {/* Server Status & Controls */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Socket Connection Pill */}
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
              isConnected
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                : "bg-rose-500/10 text-rose-400 border-rose-500/30"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isConnected ? "bg-emerald-400 animate-ping" : "bg-rose-400"
              }`}
            />
            <span className="hidden md:inline">Socket.IO:</span>
            <span>{isConnected ? "Live" : "Reconnecting"}</span>
          </div>

          {/* Database & PostGIS Badge */}
          {health && (
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-800 border border-slate-700 text-slate-300">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
              <span>PostGIS: {health.postgis.includes("3.") ? "Active (v3.4)" : health.postgis}</span>
            </div>
          )}

          {/* PWA Install Button */}
          {installable && (
            <button
              onClick={handleInstallClick}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-900/40 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:flex-row p-4 lg:p-6 gap-6 max-w-[1800px] w-full mx-auto">
        {/* Left Sidebar: Control Dashboard & Active Couriers */}
        <div className="w-full lg:w-96 flex flex-col gap-4 order-2 lg:order-1">
          {/* Device / Identity Card */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2 text-slate-200">
                <Navigation className="w-4 h-4 text-rose-400" />
                Active Device Identity
              </h2>
              {socketId && (
                <span className="text-[10px] font-mono text-slate-500">
                  sid: {socketId.slice(0, 8)}...
                </span>
              )}
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">
                Select Courier / User Identifier
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-rose-500"
                  placeholder="e.g. courier-alpha"
                />
                <button
                  onClick={() => setUserId(`courier-${Math.floor(Math.random() * 900 + 100)}`)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 border border-slate-700 transition"
                  title="Generate Random ID"
                >
                  Random
                </button>
              </div>
            </div>

            {/* GPS Telemetry Controls */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="text-xs font-medium text-slate-300">Telemetry Broadcaster</div>
              <div className="grid grid-cols-2 gap-2">
                {/* Real GPS Toggle */}
                <button
                  onClick={isTracking ? stopTracking : startTracking}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                    isTracking
                      ? "bg-amber-600 hover:bg-amber-500 text-white animate-pulse"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {isTracking ? "Stop Device GPS" : "Real Device GPS"}
                </button>

                {/* Simulated GPS Toggle */}
                <button
                  onClick={isSimulating ? stopSimulation : () => startSimulation()}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                    isSimulating
                      ? "bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/50"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  }`}
                >
                  {isSimulating ? (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      Stop Sim
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-rose-400" />
                      Simulate Route
                    </>
                  )}
                </button>
              </div>

              {/* Quick Ping Button */}
              <button
                onClick={handleManualPing}
                disabled={!isConnected}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-300 disabled:opacity-50 transition"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                Dispatch Instant Ping
              </button>
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Active Couriers Live List */}
          <div className="flex-1 p-4 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col min-h-[300px]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-semibold flex items-center gap-2 text-slate-200">
                <Layers className="w-4 h-4 text-sky-400" />
                Active Geospatial Nodes ({activeUsersList.length})
              </h2>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 mt-3 pr-1 max-h-[360px]">
              {activeUsersList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                  <Compass className="w-8 h-8 text-slate-600 animate-spin" />
                  <span>Waiting for incoming GPS pings...</span>
                  <span className="text-[11px] text-slate-600">
                    Click "Simulate Route" or "Dispatch Instant Ping"
                  </span>
                </div>
              ) : (
                activeUsersList.map((item) => {
                  const isSelected = selectedUser === item.user_id;
                  const isSelf = item.user_id === userId;
                  return (
                    <div
                      key={item.user_id}
                      onClick={() => setSelectedUser(item.user_id)}
                      className={`p-3 rounded-lg border text-xs cursor-pointer transition-all ${
                        isSelected
                          ? "bg-rose-950/30 border-rose-500 shadow-md shadow-rose-950/50"
                          : "bg-slate-950/60 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isSelf ? "bg-sky-400 animate-ping" : "bg-rose-400 animate-pulse"
                            }`}
                          />
                          {item.user_id}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                          {isSelf ? "Local" : "Remote"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-400 font-mono mb-1">
                        <span>Lat: {item.latitude.toFixed(4)}</span>
                        <span>Lng: {item.longitude.toFixed(4)}</span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-800/80 pt-1 mt-1">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(item.timestamp).toLocaleTimeString()}
                        </span>
                        {item.speed !== null && item.speed !== undefined && (
                          <span className="text-emerald-400 font-medium">
                            {(item.speed * 3.6).toFixed(1)} km/h
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Area: Interactive Geospatial Leaflet Map */}
        <div className="flex-1 flex flex-col min-h-[550px] lg:min-h-0 order-1 lg:order-2">
          <div className="flex-1 h-full min-h-[550px] rounded-xl overflow-hidden border border-slate-800 shadow-2xl relative">
            <MapComponent
              locations={locations}
              trails={trails}
              currentUserId={userId}
              selectedUserId={selectedUser}
              onSelectUser={(id) => setSelectedUser(id)}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
