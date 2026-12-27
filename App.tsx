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
import { useFonts } from 'expo-font';
import { Anton_400Regular } from '@expo-google-fonts/anton';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker';
import { SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { colors, fonts } from './src/theme';

type Tab = 'ride' | 'board' | 'feed';
const tabs: { key: Tab; icon: string; label: string }[] = [
  { key: 'ride', icon: '🛴', label: 'Ride' },
  { key: 'board', icon: '👑', label: 'Ranking' },
  { key: 'feed', icon: '📸', label: 'Clips' },
];

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('ride');
  const [fontsLoaded] = useFonts({
    Anton_400Regular,
    PermanentMarker_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });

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
        {session === undefined || !fontsLoaded ? (
          <ActivityIndicator style={{ flex: 1 }} color={colors.accent} />
        ) : !session ? (
          <LoginScreen />
        ) : (
          <>
            <View style={styles.header}>
              <Text style={styles.logo}>
                ST<Text style={{ color: colors.pink }}>a</Text>PP
              </Text>
              <Pressable onPress={() => supabase.auth.signOut()}>
                <Text style={styles.logout}>LOG UIT</Text>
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
                  <View style={[styles.tabInner, tab === t.key && styles.tabActive]}>
                    <Text style={{ fontSize: 20, opacity: tab === t.key ? 1 : 0.6 }}>{t.icon}</Text>
                    <Text style={[styles.tabLabel, tab === t.key && { color: colors.ink }]}>{t.label}</Text>
                  </View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderBottomWidth: 2,
    borderBottomColor: colors.line,
  },
  logo: {
    fontFamily: fonts.display,
    color: colors.text,
    fontSize: 30,
    letterSpacing: 1,
    textShadowColor: colors.pink,
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 1,
  },
  logout: { fontFamily: fonts.bodyBold, color: colors.muted, fontSize: 12, letterSpacing: 2 },
  tabbar: {
    flexDirection: 'row',
    borderTopWidth: 2,
    borderTopColor: colors.line,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 8,
  },
  tab: { flex: 1 },
  tabInner: { alignItems: 'center', paddingVertical: 6, borderRadius: 4, borderWidth: 2, borderColor: 'transparent' },
  tabActive: { backgroundColor: colors.lime, borderColor: colors.ink },
  tabLabel: { fontFamily: fonts.display, color: colors.muted, fontSize: 13, letterSpacing: 2, textTransform: 'uppercase' },
});
