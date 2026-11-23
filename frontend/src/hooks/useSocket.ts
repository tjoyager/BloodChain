"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { LocationPing } from "@/types";

const SOCKET_SERVER_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:8000";

export function useSocket(initialUserId: string = "courier-alpha") {
  const [userId, setUserId] = useState<string>(initialUserId);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [locations, setLocations] = useState<Record<string, LocationPing>>({});
  const [trails, setTrails] = useState<Record<string, [number, number][]>>({});
  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const geoWatchIdRef = useRef<number | null>(null);
  const simulationTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize Socket.IO connection
  useEffect(() => {
    const socket: Socket = io(SOCKET_SERVER_URL, {
      transports: ["websocket", "polling"],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      auth: { user_id: userId },
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setIsConnected(true);
      setSocketId(socket.id ?? null);
      setError(null);
      // Request already active users on join
      socket.emit("request_active_users");
    });

    socket.on("disconnect", () => {
      setIsConnected(false);
      setSocketId(null);
    });

    socket.on("connect_error", (err) => {
      setError(`Socket connection error: ${err.message}`);
    });

    // Listen to real-time location broadcast
    socket.on("location_updated", (data: LocationPing) => {
      setLocations((prev) => ({
        ...prev,
        [data.user_id]: data,
      }));

      // Update trail breadcrumbs (keep up to last 40 positions)
      setTrails((prev) => {
        const userTrail = prev[data.user_id] || [];
        const newPoint: [number, number] = [data.latitude, data.longitude];
        const nextTrail = [...userTrail, newPoint].slice(-40) as [number, number][];
        return {
          ...prev,
          [data.user_id]: nextTrail,
        };
      });
    });

    socket.on("active_users", (data: { users: LocationPing[] }) => {
      if (Array.isArray(data?.users)) {
        const initialMap: Record<string, LocationPing> = {};
        const initialTrails: Record<string, [number, number][]> = {};
        data.users.forEach((item) => {
          if (item?.user_id) {
            initialMap[item.user_id] = item;
            initialTrails[item.user_id] = [[item.latitude, item.longitude]];
          }
        });
        setLocations((prev) => ({ ...initialMap, ...prev }));
        setTrails((prev) => ({ ...initialTrails, ...prev }));
      }
    });

    socket.on("user_disconnected", (data: { user_id: string }) => {
      // Keep marker or trail if needed, or update status
    });

    return () => {
      if (geoWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
      }
      if (simulationTimerRef.current) {
        clearInterval(simulationTimerRef.current);
      }
      socket.disconnect();
    };
  }, [userId]);

  // Emit location ping to backend
  const emitLocation = useCallback(
    (coords: {
      latitude: number;
      longitude: number;
      speed?: number | null;
      heading?: number | null;
      user_id?: string;
    }) => {
      if (socketRef.current && socketRef.current.connected) {
        socketRef.current.emit("update_location", {
          user_id: coords.user_id || userId,
          latitude: coords.latitude,
          longitude: coords.longitude,
          speed: coords.speed ?? null,
          heading: coords.heading ?? null,
        });
      }
    },
    [userId]
  );

  // Start real GPS tracking using HTML5 Geolocation API
  const startTracking = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setError("Geolocation is not supported by your browser");
      return;
    }

    setIsTracking(true);
    setError(null);

    geoWatchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, speed, heading } = position.coords;
        emitLocation({ latitude, longitude, speed, heading });
      },
      (err) => {
        setError(`GPS error: ${err.message}`);
        setIsTracking(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 1000,
      }
    );
  }, [emitLocation]);

  // Stop real GPS tracking
  const stopTracking = useCallback(() => {
    if (geoWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
    }
    setIsTracking(false);
  }, []);

  // Built-in Realistic GPS Simulation for emergency blood delivery courier
  const startSimulation = useCallback(
    (simUserId: string = userId) => {
      // Sample route in Manhattan / Central Park area for realistic simulation
      const waypoints = [
        { lat: 40.785091, lng: -73.968285, heading: 45 },
        { lat: 40.787425, lng: -73.965825, heading: 50 },
        { lat: 40.789852, lng: -73.963421, heading: 60 },
        { lat: 40.792510, lng: -73.960201, heading: 70 },
        { lat: 40.794220, lng: -73.957510, heading: 90 },
        { lat: 40.793810, lng: -73.953500, heading: 130 },
        { lat: 40.791500, lng: -73.950200, heading: 160 },
        { lat: 40.787900, lng: -73.948500, heading: 190 },
        { lat: 40.784200, lng: -73.950800, heading: 220 },
        { lat: 40.781800, lng: -73.954500, heading: 240 },
        { lat: 40.780100, lng: -73.960100, heading: 270 },
        { lat: 40.781900, lng: -73.964800, heading: 320 },
      ];

      let currentIndex = 0;
      setIsSimulating(true);

      if (simulationTimerRef.current) {
        clearInterval(simulationTimerRef.current);
      }

      // Initial ping
      const initial = waypoints[0];
      emitLocation({
        latitude: initial.lat,
        longitude: initial.lng,
        heading: initial.heading,
        speed: 12.5,
        user_id: simUserId,
      });

      simulationTimerRef.current = setInterval(() => {
        currentIndex = (currentIndex + 1) % waypoints.length;
        const target = waypoints[currentIndex];
        // Add subtle micro-jitter to simulate realistic GPS variance
        const jitterLat = (Math.random() - 0.5) * 0.0003;
        const jitterLng = (Math.random() - 0.5) * 0.0003;
        const simulatedSpeed = 8 + Math.random() * 8; // 8 - 16 m/s

        emitLocation({
          latitude: target.lat + jitterLat,
          longitude: target.lng + jitterLng,
          heading: target.heading,
          speed: parseFloat(simulatedSpeed.toFixed(1)),
          user_id: simUserId,
        });
      }, 2500);
    },
    [emitLocation, userId]
  );

  const stopSimulation = useCallback(() => {
    if (simulationTimerRef.current) {
      clearInterval(simulationTimerRef.current);
      simulationTimerRef.current = null;
    }
    setIsSimulating(false);
  }, []);

  return {
    userId,
    setUserId,
    isConnected,
    socketId,
    locations,
    trails,
    isTracking,
    isSimulating,
    error,
    emitLocation,
    startTracking,
    stopTracking,
    startSimulation,
    stopSimulation,
  };
}
