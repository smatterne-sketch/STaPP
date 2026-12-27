import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable, StyleSheet } from 'react-native';
import { supabase } from '../lib/supabase';
import { flushPending } from '../lib/tracker';
import { colors } from '../theme';

type Row = {
  user_id: string;
  display_name: string;
  avatar: string;
  top_speed_kmh: number | null;
  best_avg_kmh: number | null;
  total_distance_m: number;
  rides: number;
};

const brusselsDate = (offsetDays: number) => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  // en-CA gives YYYY-MM-DD
  return d.toLocaleDateString('en-CA', { timeZone: 'Europe/Brussels' });
};

export default function LeaderboardScreen() {
  const [dayOffset, setDayOffset] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    await flushPending();
    const { data } = await supabase.rpc('leaderboard', { day: brusselsDate(dayOffset) });
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }, [dayOffset]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel('rides-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rides' }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const best = (key: 'top_speed_kmh' | 'best_avg_kmh' | 'total_distance_m') =>
    [...rows].filter((r) => r[key] != null && Number(r[key]) > 0).sort((a, b) => Number(b[key]) - Number(a[key]));

  const top = best('top_speed_kmh');
  const avg = best('best_avg_kmh');
  const dist = best('total_distance_m');

  return (
    <ScrollView
      contentContainerStyle={styles.wrap}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor="#fff" />}
    >
      <View style={styles.days}>
        {[
          [-1, 'Gisteren'],
          [0, 'Vandaag'],
        ].map(([off, label]) => (
          <Pressable
            key={label}
            onPress={() => setDayOffset(off as number)}
            style={[styles.day, dayOffset === off && { backgroundColor: colors.accent }]}
          >
            <Text style={styles.dayText}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {top[0] ? (
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>🏆 STaPPER van de dag</Text>
          <Text style={styles.heroAvatar}>{top[0].avatar}</Text>
          <Text style={styles.heroName}>{top[0].display_name}</Text>
          <Text style={styles.heroValue}>{Number(top[0].top_speed_kmh).toFixed(1)} km/u</Text>
        </View>
      ) : (
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>Nog niemand gereden… 👀</Text>
          <Text style={styles.heroName}>Wie wordt de STaPPER van de dag?</Text>
        </View>
      )}

      <Board title="🏁 Topsnelheid" rows={top} value={(r) => `${Number(r.top_speed_kmh).toFixed(1)} km/u`} />
      <Board title="⚡ Hoogste gemiddelde" rows={avg} value={(r) => `${Number(r.best_avg_kmh).toFixed(1)} km/u`} />
      <Board title="📏 Verste afstand" rows={dist} value={(r) => `${(r.total_distance_m / 1000).toFixed(2)} km`} />
    </ScrollView>
  );
}

const medals = ['🥇', '🥈', '🥉'];

function Board({ title, rows, value }: { title: string; rows: Row[]; value: (r: Row) => string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {rows.length === 0 && <Text style={styles.muted}>Nog geen ritten</Text>}
      {rows.map((r, i) => (
        <View key={r.user_id} style={styles.line}>
          <Text style={styles.pos}>{medals[i] ?? `${i + 1}.`}</Text>
          <Text style={styles.name}>
            {r.avatar} {r.display_name}
          </Text>
          <Text style={styles.value}>{value(r)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 14 },
  days: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  day: { backgroundColor: colors.card, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 20 },
  dayText: { color: colors.text, fontWeight: '700' },
  hero: { backgroundColor: colors.card, borderRadius: 20, padding: 20, alignItems: 'center', gap: 4 },
  heroLabel: { color: colors.accent, fontSize: 18, fontWeight: '800' },
  heroAvatar: { fontSize: 64 },
  heroName: { color: colors.text, fontSize: 26, fontWeight: '900', textAlign: 'center' },
  heroValue: { color: colors.accent2, fontSize: 22, fontWeight: '800' },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 8 },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  muted: { color: colors.muted },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pos: { fontSize: 20, width: 32, color: colors.text },
  name: { flex: 1, color: colors.text, fontSize: 16 },
  value: { color: colors.accent2, fontSize: 16, fontWeight: '700' },
});
