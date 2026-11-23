import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { palette, spacing, typography } from '../theme';

type Props = {
  loading: boolean;
  /** Sonraki sayfa yüklenirken hata oluştuysa mesaj; dokununca `onRetry` çağrılır. */
  error?: string | null;
  onRetry?: () => void;
};

/** Sonsuz kaydırmalı listelerin altında "daha fazla yükleniyor" göstergesi + hata/tekrar dene. */
export function LoadMoreFooter({ loading, error, onRetry }: Props) {
  if (error) {
    return (
      <Pressable
        onPress={onRetry}
        style={styles.wrap}
        accessibilityRole="button"
        accessibilityLabel="Sonraki sayfayı tekrar yükle"
      >
        <Text style={styles.error}>{error} — Tekrar dene</Text>
      </Pressable>
    );
  }
  if (!loading) return null;
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <ActivityIndicator color={palette.brandGlow} size="small" />
      <Text style={styles.text}>Daha fazla yükleniyor…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  text: { ...typography.caption, color: palette.textMuted, fontWeight: '500' },
  error: { ...typography.caption, color: palette.danger, fontWeight: '600', textAlign: 'center' },
});
