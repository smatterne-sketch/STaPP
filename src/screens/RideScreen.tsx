import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { subscribe, startRide, stopRide, requestPermissions, ActiveRide, FinishedRide } from '../lib/tracker';
import { avgSpeedKmh, MIN_DISTANCE_FOR_AVG_M } from '../lib/speed';
import { Sport, sportEmoji } from '../lib/supabase';
import { colors } from '../theme';

const fmtTime = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function RideScreen() {
  const [ride, setRide] = useState<ActiveRide | null>(null);
  const [sport, setSport] = useState<Sport>('step');
  const [last, setLast] = useState<FinishedRide | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribe(setRide), []);

  async function onStart() {
    setBusy(true);
    try {
      const problem = await requestPermissions();
      if (problem) {
        Alert.alert('Locatie nodig', problem);
        return;
      }
      setLast(null);
      await startRide(sport);
    } catch (e: any) {
      Alert.alert('Oei', e?.message ?? 'Starten lukte niet');
    } finally {
      setBusy(false);
    }
  }

  async function onStop() {
    setBusy(true);
    try {
      setLast(await stopRide());
    } finally {
      setBusy(false);
    }
  }

  if (ride) {
    const s = ride.stats;
    return (
      <View style={styles.wrap}>
        <Text style={styles.label}>{sportEmoji(ride.sport)} Nu</Text>
        <Text style={styles.speed}>{s.currentSpeedKmh.toFixed(1)}</Text>
        <Text style={styles.unit}>km/u</Text>
        {!s.lastFix && <Text style={styles.hint}>GPS zoeken… ga even buiten staan 📡</Text>}
        <View style={styles.row}>
          <Stat label="Top" value={s.maxSpeedKmh.toFixed(1)} />
          <Stat label="Gemiddeld" value={avgSpeedKmh(s).toFixed(1)} />
          <Stat label="Afstand" value={(s.distanceM / 1000).toFixed(2)} unit="km" />
        </View>
        <Text style={styles.hint}>Tijd in beweging {fmtTime(s.movingTimeS)} · telefoon mag in je zak</Text>
        <Pressable style={[styles.big, { backgroundColor: colors.danger }]} onPress={onStop} disabled={busy}>
          <Text style={styles.bigText}>STOP</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Klaar om te rijden?</Text>
      <View style={styles.row}>
        {(['step', 'skate'] as Sport[]).map((sp) => (
          <Pressable
            key={sp}
            onPress={() => setSport(sp)}
            style={[styles.sport, sport === sp && { borderColor: colors.accent }]}
          >
            <Text style={{ fontSize: 40 }}>{sportEmoji(sp)}</Text>
            <Text style={styles.sportText}>{sp === 'step' ? 'Step' : 'Skate'}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.big} onPress={onStart} disabled={busy}>
        <Text style={styles.bigText}>START</Text>
      </Pressable>
      {last && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Laatste rit {sportEmoji(last.sport)}</Text>
          <Text style={styles.cardLine}>🏁 Top: {last.max_speed_kmh} km/u</Text>
          <Text style={styles.cardLine}>
            ⚡ Gemiddeld:{' '}
            {last.distance_m >= MIN_DISTANCE_FOR_AVG_M ? `${last.avg_speed_kmh} km/u` : 'rit korter dan 500 m'}
          </Text>
          <Text style={styles.cardLine}>📏 Afstand: {(last.distance_m / 1000).toFixed(2)} km</Text>
          {last.flagged && (
            <Text style={[styles.cardLine, { color: colors.danger }]}>
              🚗 Veel te snel gemeten, telt niet mee voor het scorebord
            </Text>
          )}
          {last.distance_m < 20 && <Text style={styles.cardLine}>Te kort om op te slaan.</Text>}
        </View>
      )}
    </View>
  );
}

function Stat({ label, value, unit = 'km/u' }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statUnit}>{unit}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 16 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  label: { color: colors.muted, fontSize: 18 },
  speed: { color: colors.text, fontSize: 110, fontWeight: '900', lineHeight: 120 },
  unit: { color: colors.muted, fontSize: 20, marginTop: -12 },
  hint: { color: colors.muted, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 12 },
  stat: { backgroundColor: colors.card, borderRadius: 14, padding: 12, alignItems: 'center', minWidth: 100 },
  statValue: { color: colors.accent2, fontSize: 26, fontWeight: '800' },
  statUnit: { color: colors.muted, fontSize: 12 },
  statLabel: { color: colors.text, fontSize: 14, marginTop: 4 },
  sport: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
    minWidth: 120,
  },
  sportText: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 4 },
  big: {
    backgroundColor: colors.accent,
    width: 200,
    height: 200,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  bigText: { color: '#fff', fontSize: 36, fontWeight: '900' },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, alignSelf: 'stretch', gap: 4 },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  cardLine: { color: colors.text, fontSize: 15 },
});
