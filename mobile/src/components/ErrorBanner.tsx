import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { palette, radius, spacing } from '../theme';

type Props = { message: string | null };

export function ErrorBanner({ message }: Props) {
  if (!message) return null;
  return (
    <View style={styles.wrap}>
      <Ionicons name="alert-circle" size={18} color={palette.danger} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.35)',
    backgroundColor: 'rgba(248,113,113,0.12)',
  },
  text: { color: palette.danger, fontSize: 13, fontWeight: '600', flex: 1 },
});
