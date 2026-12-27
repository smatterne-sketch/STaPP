import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { supabase } from '../lib/supabase';
import { flushPending } from '../lib/tracker';
import { colors, fonts } from '../theme';
import { Sticker, Tag, Title, Body, Chip } from '../ui';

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
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.lime} />}
    >
      <View style={styles.days}>
        <Chip label="Gisteren" active={dayOffset === -1} onPress={() => setDayOffset(-1)} />
        <Chip label="Vandaag" active={dayOffset === 0} onPress={() => setDayOffset(0)} />
      </View>

      <Sticker shadow={colors.pink} rotate={-1.5}>
        {top[0] ? (
          <View style={styles.hero}>
            <Tag color={colors.lime} rotate={-4} size={20}>
              stapper van de dag
            </Tag>
            <Text style={styles.crown}>👑</Text>
            <Text style={styles.heroAvatar}>{top[0].avatar}</Text>
            <Text style={styles.heroName}>{top[0].display_name}</Text>
            <Text style={styles.heroValue}>{Number(top[0].top_speed_kmh).toFixed(1)} KM/U</Text>
          </View>
        ) : (
          <View style={styles.hero}>
            <Tag color={colors.lime} rotate={-3} size={20}>
              nog niemand gereden… 👀
            </Tag>
            <Title style={{ textAlign: 'center' }}>Wie claimt de kroon?</Title>
          </View>
        )}
      </Sticker>

      <Board title="Topspeed" icon="⚡" color={colors.pink} rows={top} value={(r) => Number(r.top_speed_kmh).toFixed(1)} unit="km/u" />
      <Board title="Gemiddelde" icon="🔥" color={colors.cyan} rows={avg} value={(r) => Number(r.best_avg_kmh).toFixed(1)} unit="km/u" />
      <Board title="Afstand" icon="🛣️" color={colors.lime} rows={dist} value={(r) => (r.total_distance_m / 1000).toFixed(2)} unit="km" />
    </ScrollView>
  );
}

function Board({ title, icon, color, rows, value, unit }: {
  title: string;
  icon: string;
  color: string;
  rows: Row[];
  value: (r: Row) => string;
  unit: string;
}) {
  return (
    <Sticker shadow={color}>
      <Title style={{ fontSize: 26, color }}>{icon} {title}</Title>
      {rows.length === 0 && <Body style={{ color: colors.muted }}>Nog geen ritten</Body>}
      {rows.map((r, i) => (
        <View key={r.user_id} style={[styles.line, i === 0 && styles.lineFirst]}>
          <Text style={[styles.pos, i === 0 && { color }]}>#{i + 1}</Text>
          <Text style={styles.name}>
            {r.avatar} {r.display_name}
          </Text>
          <Text style={styles.value}>
            {value(r)} <Text style={styles.unit}>{unit}</Text>
          </Text>
        </View>
      ))}
    </Sticker>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 18, gap: 22, paddingBottom: 40 },
  days: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  hero: { alignItems: 'center', gap: 2, paddingVertical: 6 },
  crown: { fontSize: 34, marginBottom: -14, marginTop: 6 },
  heroAvatar: { fontSize: 72 },
  heroName: { fontFamily: fonts.display, color: colors.text, fontSize: 44, textTransform: 'uppercase', letterSpacing: 1 },
  heroValue: { fontFamily: fonts.display, color: colors.ink, backgroundColor: colors.lime, fontSize: 24, paddingHorizontal: 12, paddingVertical: 2, transform: [{ rotate: '-2deg' }] },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
  lineFirst: { borderTopWidth: 0 },
  pos: { fontFamily: fonts.display, fontSize: 22, width: 36, color: colors.muted },
  name: { flex: 1, fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 },
  value: { fontFamily: fonts.display, color: colors.text, fontSize: 22 },
  unit: { fontFamily: fonts.body, color: colors.muted, fontSize: 12 },
});
