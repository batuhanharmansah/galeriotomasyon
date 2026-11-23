import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { isRetryableMessage } from '../errors';
import { palette, radius, spacing } from '../theme';
import { useScreenRetry } from './RetryContext';

type Props = {
  message: string | null;
  /** Verilmezse bulunduğu `Screen`'in yeniden yükleme fonksiyonu kullanılır. */
  onRetry?: () => void;
};

/**
 * Tutarlı hata gösterimi. Ağ/zaman aşımı/sunucu hatalarında "Tekrar dene" butonu çıkar;
 * doğrulama (4xx) hatalarında çıkmaz (tekrar denemek anlamsız).
 */
export function ErrorBanner({ message, onRetry }: Props) {
  const screenRetry = useScreenRetry();
  if (!message) return null;

  const retry = onRetry ?? screenRetry;
  const showRetry = Boolean(retry) && isRetryableMessage(message);

  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={18} color={palette.danger} />
      <View style={styles.body}>
        <Text style={styles.text}>{message}</Text>
        {showRetry ? (
          <Pressable
            onPress={retry ?? undefined}
            accessibilityRole="button"
            accessibilityLabel="Tekrar dene"
            style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
          >
            <Ionicons name="refresh" size={14} color={palette.textStrong} />
            <Text style={styles.retryText}>Tekrar dene</Text>
          </Pressable>
        ) : null}
      </View>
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
  body: { flex: 1, gap: spacing.sm },
  text: { color: palette.danger, fontSize: 13, fontWeight: '600' },
  retry: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  retryPressed: { opacity: 0.7 },
  retryText: { color: palette.textStrong, fontSize: 12, fontWeight: '700' },
});
