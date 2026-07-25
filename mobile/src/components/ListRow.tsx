import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { palette, radius, spacing, typography } from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  style?: ViewStyle | ViewStyle[];
};

export function ListRow({ title, subtitle, leading, right, onPress, style }: Props) {
  const body = (
    <View style={styles.row}>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.textCol}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
  if (!onPress) {
    return <View style={[styles.wrap, style]}>{body}</View>;
  }
  return (
    <Pressable
      android_ripple={{ color: palette.surfaceStrong }}
      onPress={onPress}
      style={({ pressed }) => [styles.wrap, pressed && styles.pressed, style]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: 'transparent',
  },
  pressed: { backgroundColor: palette.surfaceStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  leading: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  textCol: { flex: 1, minWidth: 0 },
  title: { ...typography.subtitle, color: palette.textStrong },
  subtitle: { ...typography.caption, color: palette.textMuted, marginTop: 3, fontWeight: '500' },
  right: { flexShrink: 0, alignItems: 'flex-end', gap: 2 },
});

export const listDivider = {
  height: 1,
  backgroundColor: palette.surfaceBorder,
  marginHorizontal: spacing.lg,
};
