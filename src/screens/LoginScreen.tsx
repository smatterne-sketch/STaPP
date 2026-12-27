import { useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { supabase, nameToEmail } from '../lib/supabase';
import { colors, fonts } from '../theme';
import { NeonButton, Tag } from '../ui';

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
    if (error) setError('Nope. Naam of wachtwoord klopt niet.');
    setBusy(false);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.logoBlock}>
        <Text style={styles.logo}>
          ST<Text style={{ color: colors.pink }}>a</Text>PP
        </Text>
        <View style={styles.tagPos}>
          <Tag color={colors.lime} rotate={-8} size={22}>
            ride the city
          </Tag>
        </View>
      </View>

      <Text style={styles.label}>WIE RIJDT ER?</Text>
      <TextInput
        style={styles.input}
        placeholder="je naam"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        value={name}
        onChangeText={setName}
      />
      <TextInput
        style={styles.input}
        placeholder="wachtwoord"
        placeholderTextColor={colors.muted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <NeonButton label="Let's go →" onPress={login} busy={busy} disabled={!name || !password} style={{ marginTop: 8 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 28, gap: 12 },
  logoBlock: { alignItems: 'center', marginBottom: 40 },
  logo: {
    fontFamily: fonts.display,
    color: colors.text,
    fontSize: 96,
    letterSpacing: 2,
    textShadowColor: colors.pink,
    textShadowOffset: { width: 5, height: 5 },
    textShadowRadius: 1,
  },
  tagPos: { position: 'absolute', bottom: -14, right: 30 },
  label: { fontFamily: fonts.display, color: colors.muted, fontSize: 16, letterSpacing: 2 },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 4,
    padding: 16,
    fontSize: 18,
    fontFamily: fonts.body,
  },
  error: { color: colors.pink, fontFamily: fonts.bodyBold, textAlign: 'center' },
});
