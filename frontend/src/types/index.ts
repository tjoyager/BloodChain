export interface LocationPing {
  id?: number;
  user_id: string;
  latitude: floatNumber;
  longitude: floatNumber;
  speed?: number | null;
  heading?: number | null;
  timestamp: string;
}

type floatNumber = number;

export interface HealthStatus {
  status: string;
  version: string;
  environment: string;
  database: string;
  postgis: string;
  timestamp: string;
}

export interface BreadcrumbPoint {
  lat: number;
  lng: number;
  timestamp: string;
}

export interface UserTrail {
  userId: string;
  points: [number, number][];
  latest: LocationPing;
}
