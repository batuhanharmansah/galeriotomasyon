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
 * Üretim: `EXPO_PUBLIC_API_URL` veya app.json `expo.extra.apiBaseUrl` zorunlu.
 *
 * Backend’in ağdan erişilebilmesi için: `php artisan serve --host=0.0.0.0 --port=8000`
 * (`composer run dev` buna göre ayarlı.)
 */
const fromEnv =
  typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL
    ? String(process.env.EXPO_PUBLIC_API_URL).replace(/\/$/, '')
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

function resolveApiBaseUrl(): string {
  if (fromEnv) {
    return fromEnv;
  }

  const extra = Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined;
  const manual = extra?.apiBaseUrl?.trim().replace(/\/$/, '');
  if (manual) {
    return manual;
  }

  if (__DEV__) {
    const url = `http://${devApiHost()}:${API_PORT}`;
    console.log('[GaleriERP] API_BASE_URL =', url);
    return url;
  }

  console.warn('[GaleriERP] Üretim: EXPO_PUBLIC_API_URL veya expo.extra.apiBaseUrl tanımlayın.');
  return `http://127.0.0.1:${API_PORT}`;
}

export const API_BASE_URL = resolveApiBaseUrl();
