import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { PrimaryButton } from '../components/PrimaryButton';
import { ErrorBanner } from '../components/ErrorBanner';
import { LegalLinks } from '../components/LegalLinks';
import { useAuth } from '../auth/AuthContext';
import { palette, spacing, typography } from '../theme';

/**
 * İlk girişte (veya koşullar güncellendiğinde) Kullanım Koşulları + KVKK Aydınlatma metni onayı.
 * Kabul edilene kadar uygulamanın geri kalanına geçilmez; kabul zaman damgası + sürüm sunucuda saklanır.
 */
export function TermsGateScreen() {
  const { acceptTerms, logout, terms } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      await acceptTerms();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Onay kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.iconWrap}>
          <Ionicons name="shield-checkmark" size={30} color={palette.brandGlow} />
        </View>
        <Text style={styles.title}>Koşulları onaylayın</Text>
        <Text style={styles.subtitle}>
          Devam etmeden önce Kullanım Koşulları'nı ve KVKK Aydınlatma Metni'ni okuyup kabul etmeniz gerekir.
        </Text>
      </View>

      <Card>
        <Text style={styles.cardText}>
          Hesabınızdaki ve galerinizdeki kişisel veriler, yürürlükteki mevzuata uygun olarak işlenir. Metinleri aşağıdan
          inceleyebilirsiniz. Sürüm: {terms?.current_version ?? '—'}
        </Text>
        <View style={{ height: spacing.md }} />
        <LegalLinks variant="list" />
      </Card>

      <ErrorBanner message={error} />

      <PrimaryButton title="Okudum, kabul ediyorum" onPress={accept} busy={busy} />
      <PrimaryButton title="Çıkış yap" variant="ghost" onPress={() => void logout()} disabled={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.xl },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(139,92,246,0.22)',
  },
  title: { ...typography.title, color: palette.textStrong },
  subtitle: { ...typography.body, color: palette.textMuted, lineHeight: 22 },
  cardText: { ...typography.body, color: palette.text, lineHeight: 22 },
});
