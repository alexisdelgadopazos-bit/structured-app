import type { Point } from './types';

const EARTH_RADIUS_M = 6371000;
// Umbral para ignorar pequeñas oscilaciones de altitud del GPS
const ELEVATION_NOISE_M = 3;

export function haversine(a: Point, b: Point): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export type TrackStats = {
  distance_m: number;
  elevation_gain_m: number;
  duration_s: number;
};

export function computeStats(points: Point[]): TrackStats {
  let distance = 0;
  let gain = 0;
  let lastEle: number | null = null;

  for (let i = 1; i < points.length; i++) {
    distance += haversine(points[i - 1], points[i]);
  }

  for (const p of points) {
    if (p.ele == null) continue;
    if (lastEle == null) {
      lastEle = p.ele;
      continue;
    }
    const diff = p.ele - lastEle;
    if (diff > ELEVATION_NOISE_M) {
      gain += diff;
      lastEle = p.ele;
    } else if (diff < -ELEVATION_NOISE_M) {
      lastEle = p.ele;
    }
  }

  const first = points.find((p) => p.t != null)?.t;
  const last = [...points].reverse().find((p) => p.t != null)?.t;
  const duration = first != null && last != null ? Math.max(0, Math.round((last - first) / 1000)) : 0;

  return {
    distance_m: Math.round(distance),
    elevation_gain_m: Math.round(gain),
    duration_s: duration,
  };
}

export function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
