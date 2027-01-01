import { ReactNode } from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle, StyleProp, TextStyle, ActivityIndicator, ImageBackground } from 'react-native';
import { colors, fonts } from './theme';

const BG = require('../assets/bg-graffiti.jpg');

/**
 * Full-screen graffiti background. The kids' names sit in the middle of the artwork,
 * so screens using this should keep their controls at the top or bottom.
 */
export function Backdrop({ children, dim = 0.15 }: { children: ReactNode; dim?: number }) {
  return (
    <ImageBackground source={BG} resizeMode="cover" style={{ flex: 1 }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(11,11,15,${dim})` }]} />
      {children}
    </ImageBackground>
  );
}

/** Dark panel that fades up from the bottom edge, so controls stay readable over the artwork. */
export function BottomPanel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View>
      {/* faux gradient (no native gradient module needed, so this ships as an OTA update) */}
      {[0.15, 0.35, 0.6].map((a) => (
        <View key={a} style={{ height: 10, backgroundColor: `rgba(11,11,15,${a})` }} />
      ))}
      <View style={[styles.panel, style]}>{children}</View>
    </View>
  );
}

/** Card with a hard offset "sticker" shadow. */
export function Sticker({
  children,
  shadow = colors.lime,
  rotate = 0,
  style,
}: {
  children: ReactNode;
  shadow?: string;
  rotate?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <View style={[StyleSheet.absoluteFill, styles.shadow, { backgroundColor: shadow }]} />
      <View style={styles.sticker}>{children}</View>
    </View>
  );
}

/** Graffiti-style label, slightly tilted. */
export function Tag({ children, color = colors.pink, rotate = -3, size = 18 }: {
  children: ReactNode;
  color?: string;
  rotate?: number;
  size?: number;
}) {
  return (
    <Text style={{ fontFamily: fonts.tag, color, fontSize: size, transform: [{ rotate: `${rotate}deg` }] }}>
      {children}
    </Text>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

/** Chunky neon button with hard shadow that "presses in". */
export function NeonButton({
  label,
  onPress,
  color = colors.lime,
  textColor = colors.ink,
  disabled,
  busy,
  style,
  size = 'md',
}: {
  label: string;
  onPress: () => void;
  color?: string;
  textColor?: string;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: 'md' | 'sm';
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} style={[{ opacity: disabled ? 0.4 : 1 }, style]}>
      {({ pressed }) => (
        <View>
          <View style={[StyleSheet.absoluteFill, styles.btnShadow]} />
          <View
            style={[
              styles.btn,
              size === 'sm' && styles.btnSm,
              { backgroundColor: color, transform: pressed ? [{ translateX: 4 }, { translateY: 4 }] : [] },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={textColor} />
            ) : (
              <Text style={[styles.btnText, size === 'sm' && { fontSize: 16 }, { color: textColor }]}>{label}</Text>
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** Small pill chip (filters, toggles). */
export function Chip({ label, active, onPress, color = colors.lime }: {
  label: string;
  active?: boolean;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: color, borderColor: color }]}
    >
      <Text style={[styles.chipText, active && { color: colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(11,11,15,0.85)', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 10 },
  shadow: { transform: [{ translateX: 5 }, { translateY: 5 }], borderRadius: 4 },
  sticker: {
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.text,
    borderRadius: 4,
    padding: 16,
    gap: 8,
  },
  title: {
    fontFamily: fonts.display,
    color: colors.text,
    fontSize: 32,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  body: { fontFamily: fonts.body, color: colors.text, fontSize: 16 },
  btnShadow: { backgroundColor: colors.text, transform: [{ translateX: 4 }, { translateY: 4 }], borderRadius: 4 },
  btn: {
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: 4,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  btnSm: { paddingVertical: 10, paddingHorizontal: 14 },
  btnText: { fontFamily: fonts.display, fontSize: 22, textTransform: 'uppercase', letterSpacing: 1 },
  chip: {
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  chipText: { fontFamily: fonts.bodyBold, color: colors.text, textTransform: 'uppercase', fontSize: 13, letterSpacing: 1 },
});
