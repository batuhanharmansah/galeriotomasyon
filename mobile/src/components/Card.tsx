import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { palette, radius, shadow, spacing } from '../theme';

type Props = {
  children: ReactNode;
  style?: ViewStyle | ViewStyle[];
  padded?: boolean;
};

/** Yarı saydam, hafif çerçeveli, yumuşak gölgeli kart kabuğu. */
export function Card({ children, style, padded = true }: Props) {
  return <View style={[styles.card, padded && styles.padded, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    borderRadius: radius.xl,
    ...shadow.soft,
  },
  padded: {
    padding: spacing.lg,
  },
});
