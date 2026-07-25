import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { gradients, palette, radius, shadow, spacing } from '../theme';

type Props = {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: 'primary' | 'danger' | 'ghost';
  fullWidth?: boolean;
  icon?: React.ReactNode;
};

export function PrimaryButton({ title, onPress, disabled, busy, variant = 'primary', fullWidth = true, icon }: Props) {
  const inactive = disabled || busy;
  if (variant === 'ghost') {
    return (
      <Pressable
        onPress={inactive ? undefined : onPress}
        style={({ pressed }) => [
          styles.ghost,
          fullWidth && styles.fullWidth,
          pressed && !inactive && styles.ghostPressed,
          inactive && styles.disabled,
        ]}
      >
        {icon ? <View style={styles.icon}>{icon}</View> : null}
        {busy ? <ActivityIndicator color={palette.textStrong} /> : <Text style={styles.ghostText}>{title}</Text>}
      </Pressable>
    );
  }

  const colors = variant === 'danger' ? gradients.buttonDanger : gradients.button;
  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      style={({ pressed }) => [styles.wrap, fullWidth && styles.fullWidth, pressed && !inactive && styles.pressed, inactive && styles.disabled]}
    >
      <LinearGradient colors={colors as unknown as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bg}>
        {icon ? <View style={styles.icon}>{icon}</View> : null}
        {busy ? <ActivityIndicator color={palette.textStrong} /> : <Text style={styles.text}>{title}</Text>}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', ...shadow.glow },
  fullWidth: { alignSelf: 'stretch' },
  bg: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  text: { color: palette.textStrong, fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
  ghost: {
    minHeight: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: palette.surface,
  },
  ghostText: { color: palette.text, fontSize: 15, fontWeight: '600' },
  ghostPressed: { backgroundColor: palette.surfaceStrong },
  pressed: { opacity: 0.92 },
  disabled: { opacity: 0.55 },
  icon: { alignItems: 'center', justifyContent: 'center' },
});
