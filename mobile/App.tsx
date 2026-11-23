import 'react-native-gesture-handler';
import * as Notifications from 'expo-notifications';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth/AuthContext';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { CONFIG_ERROR } from './src/config';
import { initSentry, wrapWithSentry } from './src/observability/sentry';
import { RootNavigator } from './src/navigation/RootNavigator';
import { palette, spacing, typography } from './src/theme';

// Hata takibi en erken noktada başlatılır (geliştirmede / DSN yokken no-op).
initSentry();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Üretim derlemesinde EXPO_PUBLIC_API_URL eksik/geçersizse: açık, Türkçe yapılandırma hatası. */
function ConfigErrorView({ message }: { message: string }) {
  return (
    <View style={styles.config} accessibilityRole="alert">
      <Text style={styles.configTitle}>Uygulama yapılandırılmamış</Text>
      <Text style={styles.configBody}>{message}</Text>
    </View>
  );
}

function App() {
  if (CONFIG_ERROR) {
    return <ConfigErrorView message={CONFIG_ERROR} />;
  }

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

export default wrapWithSentry(App);

const styles = StyleSheet.create({
  config: {
    flex: 1,
    backgroundColor: palette.bgDeep,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  configTitle: { ...typography.title, color: palette.textStrong, textAlign: 'center' },
  configBody: { ...typography.body, color: palette.danger, textAlign: 'center', lineHeight: 22 },
});
