import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Laravel `php artisan serve` portu (composer dev ile aynı). */
const API_PORT = 8000;

/**
 * İstekler: `${API_BASE_URL}/api/v1/...` (bkz. api.ts)
 *
 * Geliştirme (__DEV__):
 * - Expo, Metro’nun host’unu verir → aynı makinenin LAN IP’si (fiziksel telefon + Expo Go için doğru adres).
 * - Yoksa Android emülatör: 10.0.2.2, iOS simülatör: 127.0.0.1
 *
 * Üretim (release build): `EXPO_PUBLIC_API_URL` (eas.json → build.<profil>.env) ZORUNLUDUR ve `https://` olmalıdır.
 * Eksik/geçersizse `CONFIG_ERROR` dolar; App.tsx kullanıcıya açık bir hata ekranı gösterir,
 * `apiFetch` ise hiçbir istek atmadan aynı hatayı fırlatır (sessizce yanlış sunucuya gitmez).
 *
 * Backend’in ağdan erişilebilmesi için: `php artisan serve --host=0.0.0.0 --port=8000`
 * (`composer run dev` buna göre ayarlı.)
 */
const fromEnv =
  typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL
    ? String(process.env.EXPO_PUBLIC_API_URL).trim().replace(/\/$/, '')
    : null;

function hostFromExpoDevServer(): string | null {
  const uri =
    Constants.expoConfig?.hostUri ??
    (Constants.expoGoConfig as { debuggerHost?: string } | undefined)?.debuggerHost ??
    null;
  if (!uri || typeof uri !== 'string') {
    return null;
  }
  const host = uri.split(':')[0]?.trim();
  if (!host || host === 'localhost' || host === '127.0.0.1') {
    return null;
  }
  return host;
}

function devApiHost(): string {
  const lan = hostFromExpoDevServer();
  if (lan) {
    return lan;
  }
  if (Platform.OS === 'android') {
    return '10.0.2.2';
  }
  return '127.0.0.1';
}

export const MISSING_API_URL_MESSAGE =
  'Uygulama yapılandırması eksik: EXPO_PUBLIC_API_URL tanımlı değil. ' +
  'Derlemeyi eas.json içindeki ilgili profilin env ayarıyla (örn. https://api.sirketiniz.com) yeniden alın.';

export const INSECURE_API_URL_MESSAGE =
  'Uygulama yapılandırması geçersiz: üretimde EXPO_PUBLIC_API_URL "https://" ile başlamalıdır.';

type Resolved = { baseUrl: string; error: string | null };

function resolveApiBaseUrl(): Resolved {
  const extra = Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined;
  const manual = extra?.apiBaseUrl?.trim().replace(/\/$/, '');
  const configured = fromEnv || manual || null;

  if (__DEV__) {
    const url = configured ?? `http://${devApiHost()}:${API_PORT}`;
    console.log('[GaleriERP] API_BASE_URL =', url);
    return { baseUrl: url, error: null };
  }

  if (!configured) {
    return { baseUrl: '', error: MISSING_API_URL_MESSAGE };
  }
  if (!/^https:\/\//i.test(configured)) {
    return { baseUrl: configured, error: INSECURE_API_URL_MESSAGE };
  }
  return { baseUrl: configured, error: null };
}

const resolved = resolveApiBaseUrl();

export const API_BASE_URL = resolved.baseUrl;

/** Üretimde yapılandırma hatası varsa açıklayıcı Türkçe mesaj; yoksa null. */
export const CONFIG_ERROR: string | null = resolved.error;

/**
 * Sentry DSN (yalnızca release). Geliştirmede ve DSN boşken Sentry devre dışıdır.
 * DSN gizli anahtar değildir ancak yine de EAS ortam değişkeni olarak verilir.
 */
export const SENTRY_DSN: string | null =
  typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_SENTRY_DSN
    ? String(process.env.EXPO_PUBLIC_SENTRY_DSN).trim() || null
    : null;

/** Uygulama içi ortam adı (Sentry environment etiketi). */
export const APP_ENV: string =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_APP_ENV) || (__DEV__ ? 'development' : 'production');
