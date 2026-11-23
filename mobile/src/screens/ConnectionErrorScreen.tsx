import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GradientBackground } from '../components/GradientBackground';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAuth } from '../auth/AuthContext';
import { palette, radius, spacing, typography } from '../theme';

/** Açılışta oturum sunucudan doğrulanamadığında (çevrimdışı / sunucu hatası) gösterilir. */
export function ConnectionErrorScreen() {
  const { bootError, retryBoot, logout } = useAuth();
  const [busy, setBusy] = useState(false);

  const retry = async () => {
    setBusy(true);
    try {
      await retryBoot();
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <View style={styles.root} accessibilityRole="alert">
        <View style={styles.iconWrap}>
          <Ionicons name="cloud-offline" size={34} color={palette.warning} />
        </View>
        <Text style={styles.title}>Bağlantı kurulamadı</Text>
        <Text style={styles.body}>{bootError}</Text>
        <View style={styles.actions}>
          <PrimaryButton title="Tekrar dene" onPress={retry} busy={busy} />
          <PrimaryButton title="Oturumu kapat" variant="ghost" onPress={() => void logout()} disabled={busy} />
        </View>
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.md },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245,158,11,0.16)',
  },
  title: { ...typography.title, color: palette.textStrong, textAlign: 'center' },
  body: { ...typography.body, color: palette.textMuted, textAlign: 'center', lineHeight: 22, maxWidth: 340 },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.lg },
});
