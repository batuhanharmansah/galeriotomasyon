import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import { APP_ENV, SENTRY_DSN } from '../config';

/**
 * Hata takibi. Geliştirmede (__DEV__) ve DSN tanımsızken tamamen devre dışıdır (no-op).
 * DSN: `EXPO_PUBLIC_SENTRY_DSN` (eas.json build env / EAS secret).
 */
export const SENTRY_ENABLED = !__DEV__ && Boolean(SENTRY_DSN);

export function initSentry(): void {
  if (!SENTRY_ENABLED) return;

  Sentry.init({
    dsn: SENTRY_DSN as string,
    environment: APP_ENV,
    release: Constants.expoConfig?.version,
    enabled: true,
    // KVKK: IP, çerez, kullanıcı e-postası gibi PII otomatik toplanmasın.
    sendDefaultPii: false,
    tracesSampleRate: 0.1,
    beforeSend(event) {
      // İstek gövdesi / başlıkları (Authorization) olaya girmesin.
      if (event.request) {
        delete event.request.headers;
        delete event.request.data;
        delete event.request.cookies;
      }
      return event;
    },
  });
}

export function captureError(error: unknown, context?: Record<string, unknown>): void {
  if (!SENTRY_ENABLED) {
    if (__DEV__) console.error('[GaleriERP] captureError', error, context);
    return;
  }
  Sentry.captureException(error, context ? { extra: context } : undefined);
}

/** Oturum açan kullanıcıyı yalnızca sayısal id ile ilişkilendirir (e-posta/ad gönderilmez). */
export function setSentryUser(userId: number | null): void {
  if (!SENTRY_ENABLED) return;
  Sentry.setUser(userId ? { id: String(userId) } : null);
}

export const wrapWithSentry = SENTRY_ENABLED ? Sentry.wrap : <T>(component: T): T => component;
