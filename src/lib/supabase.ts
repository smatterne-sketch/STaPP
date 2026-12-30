import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = Boolean(url && key);
// Shown on the login screen to help diagnose config problems (not secret).
export const supabaseHost = url ? url.replace(/^https?:\/\//, '') : 'NIET INGESTELD';

if (!url || !key) {
  console.warn('Supabase env vars missing: copy .env.example to .env');
}

export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

// Kids log in with just their name; accounts are created by the parent
// in the Supabase dashboard as <name>@<LOGIN_DOMAIN> (no real mail is sent).
export const LOGIN_DOMAIN = 'stapp.family';
export const nameToEmail = (name: string) =>
  `${name.trim().toLowerCase().replace(/\s+/g, '')}@${LOGIN_DOMAIN}`;

export type Sport = 'step' | 'skate';
export const sportEmoji = (s: Sport) => (s === 'step' ? '🛴' : '🛹');
