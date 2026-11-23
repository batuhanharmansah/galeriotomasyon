import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientBackground } from '../components/GradientBackground';
import { PrimaryButton } from '../components/PrimaryButton';
import { ErrorBanner } from '../components/ErrorBanner';
import { LegalLinks } from '../components/LegalLinks';
import { useAuth } from '../auth/AuthContext';
import { gradients, palette, radius, shadow, spacing, typography } from '../theme';

export function AuthScreen() {
  const { login, busy, error } = useAuth();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = async () => {
    try {
      await login(email, password);
    } catch {
      /* hata üstte banner olarak gösterilir */
    }
  };

  return (
    <GradientBackground variant="authHero">
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: insets.top + spacing.huge, paddingBottom: insets.bottom + spacing.xxxl },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <View style={styles.logoBadge}>
              <LinearGradient
                colors={gradients.button as unknown as [string, string]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoGradient}
              >
                <Text style={styles.logoText}>G</Text>
              </LinearGradient>
            </View>
            <Text style={styles.brand}>
              Galeri<Text style={styles.brandAccent}>ERP</Text>
            </Text>
            <Text style={styles.tagline}>Stok, cari, kasa ve gün sonu — cepte tek ekranda.</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Hoş geldiniz</Text>
            <Text style={styles.cardSubtitle}>Hesabınıza giriş yaparak galerinizi yönetin.</Text>

            <View style={styles.fieldBlock}>
              <Field label="E-posta">
                <TextInput
                  style={styles.input}
                  placeholder="ornek@firma.com"
                  placeholderTextColor={palette.textSubtle}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  value={email}
                  onChangeText={setEmail}
                />
              </Field>
              <Field label="Şifre">
                <TextInput
                  style={styles.input}
                  placeholder="••••••••"
                  placeholderTextColor={palette.textSubtle}
                  secureTextEntry
                  autoComplete="password"
                  textContentType="password"
                  value={password}
                  onChangeText={setPassword}
                />
              </Field>
            </View>

            <ErrorBanner message={error} />

            <View style={{ height: spacing.lg }} />
            <PrimaryButton title="Giriş yap" onPress={submit} busy={busy} />
          </View>

          <LegalLinks />
        </ScrollView>
      </KeyboardAvoidingView>
    </GradientBackground>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
  },
  hero: { alignItems: 'flex-start', gap: spacing.md, paddingHorizontal: spacing.xs, marginBottom: spacing.xl },
  logoBadge: { ...shadow.glow },
  logoGradient: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#fff', fontSize: 26, fontWeight: '900', letterSpacing: -1 },
  brand: { ...typography.display, color: palette.textStrong },
  brandAccent: { color: palette.brandGlow },
  tagline: { ...typography.body, color: 'rgba(255,255,255,0.78)', maxWidth: 320, lineHeight: 22 },
  card: {
    backgroundColor: 'rgba(15,23,42,0.72)',
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    padding: spacing.xl,
    ...shadow.soft,
  },
  cardTitle: { ...typography.heading, color: palette.textStrong, marginBottom: 4 },
  cardSubtitle: {
    ...typography.body,
    color: palette.textMuted,
    fontWeight: '500',
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  fieldBlock: { gap: 0 },
  fieldLabel: {
    ...typography.caption,
    color: palette.textMuted,
    marginBottom: 6,
    fontWeight: '600',
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    fontSize: 15,
    color: palette.textStrong,
  },
});
