// Pure GPS processing: filters noisy fixes and computes ride stats.
// Kept free of React/Expo imports so it is easy to test.

export type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number | null; // meters
  speed: number | null; // m/s, reported by the GPS chip (Doppler)
  timestamp: number; // ms
};

export type RideStats = {
  distanceM: number;
  movingTimeS: number;
  maxSpeedKmh: number;
  currentSpeedKmh: number;
  suspicious: boolean; // something faster than a scooter/skateboard was measured
  lastFix: Fix | null;
  window: number[]; // last few speeds (m/s) for spike filtering
};

export const MAX_ACCURACY_M = 20; // ignore fixes less accurate than this
export const MAX_PLAUSIBLE_KMH = 60; // GPS glitch above this: ignore the fix
export const SUSPICIOUS_KMH = 40; // above this the ride is flagged ("zat je in de auto?")
export const MOVING_MIN_MS = 0.8; // below ~3 km/h we consider the rider standing still
export const MIN_DISTANCE_FOR_AVG_M = 500; // avg speed only counts for rides >= 500 m
const MAX_GAP_S = 10; // don't count time across long GPS gaps

export const emptyStats = (): RideStats => ({
  distanceM: 0,
  movingTimeS: 0,
  maxSpeedKmh: 0,
  currentSpeedKmh: 0,
  suspicious: false,
  lastFix: null,
  window: [],
});

const toKmh = (ms: number) => ms * 3.6;

export function haversineM(a: Fix, b: Fix): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Feed one GPS fix into the stats. Returns new stats (does not mutate). */
export function addFix(prev: RideStats, fix: Fix): RideStats {
  if (fix.accuracy == null || fix.accuracy > MAX_ACCURACY_M) return prev;

  const s: RideStats = { ...prev, window: [...prev.window] };
  const last = prev.lastFix;

  if (!last) {
    s.lastFix = fix;
    return s;
  }

  const dt = (fix.timestamp - last.timestamp) / 1000;
  if (dt <= 0) return prev;

  const segM = haversineM(last, fix);
  const segSpeed = segM / dt;
  // Prefer the chip's Doppler speed; fall back to position delta.
  const speed = fix.speed != null && fix.speed >= 0 ? fix.speed : segSpeed;

  if (toKmh(speed) > MAX_PLAUSIBLE_KMH || toKmh(segSpeed) > MAX_PLAUSIBLE_KMH * 1.5) {
    // Glitch: skip it but move the anchor so we don't create a huge jump next time.
    s.lastFix = fix;
    return s;
  }

  s.currentSpeedKmh = speed >= MOVING_MIN_MS ? toKmh(speed) : 0;

  // Top speed = best median of 3 consecutive samples, so a single spike doesn't count.
  s.window.push(speed);
  if (s.window.length > 3) s.window.shift();
  if (s.window.length === 3) {
    const sustained = toKmh(median(s.window));
    if (sustained > s.maxSpeedKmh) s.maxSpeedKmh = sustained;
    if (sustained > SUSPICIOUS_KMH) s.suspicious = true;
  }

  if (speed >= MOVING_MIN_MS && dt <= MAX_GAP_S) {
    s.distanceM += segM;
    s.movingTimeS += dt;
  }

  s.lastFix = fix;
  return s;
}

export function avgSpeedKmh(s: Pick<RideStats, 'distanceM' | 'movingTimeS'>): number {
  return s.movingTimeS > 0 ? toKmh(s.distanceM / s.movingTimeS) : 0;
}
