import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { subscribe, startRide, stopRide, requestPermissions, ActiveRide, FinishedRide } from '../lib/tracker';
import { avgSpeedKmh, MIN_DISTANCE_FOR_AVG_M } from '../lib/speed';
import { Sport, sportEmoji } from '../lib/supabase';
import { colors, fonts } from '../theme';
import { Sticker, Tag, Title, Body, NeonButton, Backdrop, BottomPanel } from '../ui';

const fmtTime = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Speed → vibe colour, so the big number "heats up" the faster you go.
const speedColor = (kmh: number) =>
  kmh >= 25 ? colors.pink : kmh >= 15 ? colors.orange : kmh >= 5 ? colors.lime : colors.text;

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
        <View style={styles.liveRow}>
          <View style={styles.liveDot} />
          <Text style={styles.live}>LIVE · {ride.sport === 'step' ? 'STEP' : 'SKATE'} {sportEmoji(ride.sport)}</Text>
        </View>

        <View style={styles.speedBlock}>
          <Text style={[styles.speed, { color: speedColor(s.currentSpeedKmh) }]}>
            {s.currentSpeedKmh.toFixed(0)}
          </Text>
          <Text style={styles.unit}>KM/U</Text>
        </View>

        {!s.lastFix && <Tag color={colors.cyan} rotate={-2}>gps zoeken… even naar buiten 📡</Tag>}

        <View style={styles.row}>
          <Stat label="TOP" value={s.maxSpeedKmh.toFixed(1)} color={colors.pink} rotate={-2} />
          <Stat label="GEM" value={avgSpeedKmh(s).toFixed(1)} color={colors.cyan} rotate={1.5} />
          <Stat label="KM" value={(s.distanceM / 1000).toFixed(2)} color={colors.lime} rotate={-1} />
        </View>

        <Body style={styles.hint}>⏱ {fmtTime(s.movingTimeS)} onderweg · gsm mag in je zak</Body>

        <BigButton label="STOP" color={colors.pink} onPress={onStop} disabled={busy} />
      </View>
    );
  }

  return (
    <Backdrop dim={0.1}>
      <View style={styles.topBar}>
        <Title style={{ fontSize: 34 }}>Ready to ride?</Title>
      </View>

      {/* keep the middle free: that's where the names are in the artwork */}
      <View style={{ flex: 1 }} />

      <BottomPanel>
        {last && (
          <View style={styles.lastRow}>
            <Text style={styles.lastTitle}>LAATSTE RIT {sportEmoji(last.sport)}</Text>
            <View style={styles.lastStats}>
              <Mini label="TOP" value={`${last.max_speed_kmh}`} color={colors.pink} />
              <Mini
                label="GEM"
                value={last.distance_m >= MIN_DISTANCE_FOR_AVG_M ? `${last.avg_speed_kmh}` : '–'}
                color={colors.cyan}
              />
              <Mini label="KM" value={(last.distance_m / 1000).toFixed(2)} color={colors.lime} />
            </View>
            {last.flagged && (
              <Tag color={colors.pink} rotate={-2} size={15}>
                turbo-modus? 🚗 telt niet mee
              </Tag>
            )}
            {last.distance_m < 20 && <Body style={{ color: colors.muted, fontSize: 13 }}>Te kort om op te slaan.</Body>}
          </View>
        )}

        <View style={styles.sportRow}>
          {(['step', 'skate'] as Sport[]).map((sp) => {
            const active = sport === sp;
            const c = sp === 'step' ? colors.lime : colors.pink;
            return (
              <Pressable
                key={sp}
                onPress={() => setSport(sp)}
                style={[styles.sportBtn, active && { borderColor: c, backgroundColor: 'rgba(255,255,255,0.06)' }]}
              >
                <Text style={{ fontSize: 26 }}>{sportEmoji(sp)}</Text>
                <Text style={[styles.sportText, active && { color: c }]}>{sp === 'step' ? 'STEP' : 'SKATE'}</Text>
              </Pressable>
            );
          })}
        </View>

        <NeonButton label="Send it 🔥" color={colors.lime} onPress={onStart} busy={busy} style={styles.sendIt} />
      </BottomPanel>
    </Backdrop>
  );
}

function Mini({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={[styles.miniValue, { color }]}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

function BigButton({ label, color, onPress, disabled }: {
  label: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ marginTop: 8 }}>
      {({ pressed }) => (
        <View>
          <View style={[styles.bigShadow]} />
          <View
            style={[
              styles.big,
              { backgroundColor: color, transform: pressed ? [{ translateX: 6 }, { translateY: 6 }] : [] },
            ]}
          >
            <Text style={styles.bigText}>{label}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

function Stat({ label, value, color, rotate }: { label: string; value: string; color: string; rotate: number }) {
  return (
    <Sticker shadow={color} rotate={rotate}>
      <View style={styles.stat}>
        <Text style={[styles.statValue, { color }]}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </Sticker>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 22 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.pink },
  live: { fontFamily: fonts.display, color: colors.text, fontSize: 18, letterSpacing: 2 },
  speedBlock: { alignItems: 'center' },
  speed: { fontFamily: fonts.display, fontSize: 170, lineHeight: 190 },
  unit: { fontFamily: fonts.display, color: colors.muted, fontSize: 22, letterSpacing: 4, marginTop: -16 },
  hint: { color: colors.muted, textAlign: 'center', fontSize: 14 },
  row: { flexDirection: 'row', gap: 16 },
  stat: { alignItems: 'center', minWidth: 72 },
  statValue: { fontFamily: fonts.display, fontSize: 30 },
  statLabel: { fontFamily: fonts.bodyBold, color: colors.text, fontSize: 12, letterSpacing: 2 },
  sport: { alignItems: 'center', minWidth: 100, paddingVertical: 4 },
  topBar: { alignItems: 'center', paddingVertical: 10, backgroundColor: 'rgba(11,11,15,0.55)' },
  lastRow: { gap: 4, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
  lastTitle: { fontFamily: fonts.display, color: colors.muted, fontSize: 14, letterSpacing: 2 },
  lastStats: { flexDirection: 'row' },
  miniValue: { fontFamily: fonts.display, fontSize: 24 },
  miniLabel: { fontFamily: fonts.bodyBold, color: colors.text, fontSize: 11, letterSpacing: 2 },
  sportRow: { flexDirection: 'row', gap: 10 },
  sportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 4,
  },
  sendIt: { marginTop: 4, marginBottom: 4 },
  sportText: { fontFamily: fonts.display, color: colors.text, fontSize: 20, letterSpacing: 2 },
  bigShadow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.text,
    transform: [{ translateX: 6 }, { translateY: 6 }],
  },
  big: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 3,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigText: { fontFamily: fonts.display, color: colors.ink, fontSize: 48, lineHeight: 52, textAlign: 'center', letterSpacing: 2 },
});
