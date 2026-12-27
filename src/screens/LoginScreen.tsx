import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { supabase, nameToEmail } from '../lib/supabase';
import { colors } from '../theme';

export default function LoginScreen() {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function login() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: nameToEmail(name),
      password,
    });
    if (error) setError('Naam of wachtwoord klopt niet.');
    setBusy(false);
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.logo}>STaPP</Text>
      <Text style={styles.sub}>Wie is de STaPPER van de dag?</Text>
      <TextInput
        style={styles.input}
        placeholder="Je naam"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        value={name}
        onChangeText={setName}
      />
      <TextInput
        style={styles.input}
        placeholder="Wachtwoord"
        placeholderTextColor={colors.muted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={styles.button} onPress={login} disabled={busy || !name || !password}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Inloggen</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  logo: { color: colors.accent, fontSize: 56, fontWeight: '900', textAlign: 'center' },
  sub: { color: colors.muted, textAlign: 'center', marginBottom: 24 },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
  },
  error: { color: colors.danger, textAlign: 'center' },
  button: { backgroundColor: colors.accent, borderRadius: 12, padding: 16, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '700' },
});
