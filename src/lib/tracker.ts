// Background GPS tracking via an Android foreground service.
// Works with the phone locked in a pocket: Android shows a persistent
// notification ("STaPP meet je snelheid") while a ride is active.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addFix, emptyStats, RideStats, avgSpeedKmh, MIN_DISTANCE_FOR_AVG_M } from './speed';
import { supabase, Sport } from './supabase';

export const TASK = 'stapp-ride-tracking';
const STATE_KEY = 'stapp.activeRide';
const PENDING_KEY = 'stapp.pendingRides';

export type ActiveRide = {
  sport: Sport;
  startedAt: number;
  stats: RideStats;
};

type Listener = (ride: ActiveRide | null) => void;
const listeners = new Set<Listener>();
let current: ActiveRide | null = null;
let loaded = false;

async function load(): Promise<ActiveRide | null> {
  if (!loaded) {
    const raw = await AsyncStorage.getItem(STATE_KEY);
    current = raw ? JSON.parse(raw) : null;
    loaded = true;
  }
  return current;
}

async function save(ride: ActiveRide | null) {
  current = ride;
  if (ride) await AsyncStorage.setItem(STATE_KEY, JSON.stringify(ride));
  else await AsyncStorage.removeItem(STATE_KEY);
  listeners.forEach((l) => l(ride));
}

// Must run at module scope (imported from index.ts) so Android can find the
// task even when the JS side is restarted in the background.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data) return;
  const ride = await load();
  if (!ride) return;
  let stats = ride.stats;
  for (const l of data.locations) {
    stats = addFix(stats, {
      latitude: l.coords.latitude,
      longitude: l.coords.longitude,
      accuracy: l.coords.accuracy,
      speed: l.coords.speed,
      timestamp: l.timestamp,
    });
  }
  await save({ ...ride, stats });
});

export function subscribe(l: Listener) {
  listeners.add(l);
  load().then(l);
  return () => {
    listeners.delete(l);
  };
}

// Only "while using the app" is needed: the ride is started from the open app as an
// Android foreground service (with notification), which keeps receiving GPS when the
// screen is locked / phone is in a pocket. No "Allow all the time" required.
export async function requestPermissions(): Promise<string | null> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted')
    return 'Zonder locatie-toegang kan STaPP je snelheid niet meten. Kies "Tijdens gebruik van de app".';
  return null;
}

export async function startRide(sport: Sport) {
  await save({ sport, startedAt: Date.now(), stats: emptyStats() });
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 1000,
    distanceInterval: 0,
    foregroundService: {
      notificationTitle: 'STaPP meet je snelheid 🛴',
      notificationBody: 'Open de app om je rit te stoppen.',
      notificationColor: '#FF6B00',
      killServiceOnDestroy: false,
    },
  });
}

export type FinishedRide = {
  sport: Sport;
  started_at: string;
  ended_at: string;
  distance_m: number;
  duration_s: number;
  max_speed_kmh: number;
  avg_speed_kmh: number;
  flagged: boolean;
};

export async function stopRide(): Promise<FinishedRide | null> {
  if (await TaskManager.isTaskRegisteredAsync(TASK)) {
    await Location.stopLocationUpdatesAsync(TASK);
  }
  const ride = await load();
  await save(null);
  if (!ride) return null;
  const s = ride.stats;
  const finished: FinishedRide = {
    sport: ride.sport,
    started_at: new Date(ride.startedAt).toISOString(),
    ended_at: new Date().toISOString(),
    distance_m: Math.round(s.distanceM),
    duration_s: Math.round(s.movingTimeS),
    max_speed_kmh: round1(s.maxSpeedKmh),
    avg_speed_kmh: s.distanceM >= MIN_DISTANCE_FOR_AVG_M ? round1(avgSpeedKmh(s)) : 0,
    flagged: s.suspicious,
  };
  if (finished.distance_m < 20) return finished; // nothing worth saving
  await queue(finished);
  await flushPending();
  return finished;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

async function queue(r: FinishedRide) {
  const raw = await AsyncStorage.getItem(PENDING_KEY);
  const list: FinishedRide[] = raw ? JSON.parse(raw) : [];
  list.push(r);
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(list));
}

/** Upload rides that were saved offline. Safe to call any time. */
export async function flushPending() {
  const raw = await AsyncStorage.getItem(PENDING_KEY);
  const list: FinishedRide[] = raw ? JSON.parse(raw) : [];
  if (!list.length) return;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  const { error } = await supabase
    .from('rides')
    .insert(list.map((r) => ({ ...r, user_id: data.user!.id })));
  if (!error) await AsyncStorage.removeItem(PENDING_KEY);
}
