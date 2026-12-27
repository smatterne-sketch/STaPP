import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './src/lib/supabase';
import { flushPending } from './src/lib/tracker';
import LoginScreen from './src/screens/LoginScreen';
import RideScreen from './src/screens/RideScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import FeedScreen from './src/screens/FeedScreen';
import { colors } from './src/theme';

type Tab = 'ride' | 'board' | 'feed';
const tabs: { key: Tab; icon: string; label: string }[] = [
  { key: 'ride', icon: '🛴', label: 'Rijden' },
  { key: 'board', icon: '🏆', label: 'Scorebord' },
  { key: 'feed', icon: '📸', label: 'Feed' },
];

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('ride');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) flushPending();
  }, [session]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        {session === undefined ? (
          <ActivityIndicator style={{ flex: 1 }} color={colors.accent} />
        ) : !session ? (
          <LoginScreen />
        ) : (
          <>
            <View style={styles.header}>
              <Text style={styles.logo}>STaPP</Text>
              <Pressable onPress={() => supabase.auth.signOut()}>
                <Text style={styles.logout}>Uitloggen</Text>
              </Pressable>
            </View>
            <View style={{ flex: 1 }}>
              {tab === 'ride' && <RideScreen />}
              {tab === 'board' && <LeaderboardScreen />}
              {tab === 'feed' && <FeedScreen userId={session.user.id} />}
            </View>
            <View style={styles.tabbar}>
              {tabs.map((t) => (
                <Pressable key={t.key} style={styles.tab} onPress={() => setTab(t.key)}>
                  <Text style={{ fontSize: 24, opacity: tab === t.key ? 1 : 0.5 }}>{t.icon}</Text>
                  <Text style={[styles.tabLabel, tab === t.key && { color: colors.accent }]}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  logo: { color: colors.accent, fontSize: 24, fontWeight: '900' },
  logout: { color: colors.muted },
  tabbar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.card, paddingVertical: 6 },
  tab: { flex: 1, alignItems: 'center' },
  tabLabel: { color: colors.muted, fontSize: 12 },
});
