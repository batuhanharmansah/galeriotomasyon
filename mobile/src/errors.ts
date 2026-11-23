/**
 * Tutarlı ağ/sunucu hata modeli.
 *
 * `ApiError.kind`:
 *  - 'network'      → sunucuya ulaşılamadı (çevrimdışı, DNS, TLS)
 *  - 'timeout'      → istek zaman aşımına uğradı
 *  - 'server'       → 5xx
 *  - 'unauthorized' → 401 (oturum geçersiz; AuthContext otomatik çıkış yapar)
 *  - 'http'         → diğer 4xx (doğrulama vb.; mesaj sunucudan gelir)
 */
export type ApiErrorKind = 'network' | 'timeout' | 'server' | 'unauthorized' | 'http';

export const NETWORK_ERROR_MESSAGE =
  'İnternet bağlantısı kurulamadı. Bağlantınızı kontrol edip tekrar deneyin.';
export const TIMEOUT_ERROR_MESSAGE = 'İstek zaman aşımına uğradı. Lütfen tekrar deneyin.';
export const SERVER_ERROR_MESSAGE = 'Sunucu şu anda yanıt veremiyor. Lütfen biraz sonra tekrar deneyin.';
export const SESSION_EXPIRED_MESSAGE = 'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.';

const RETRYABLE_MESSAGES = new Set<string>([
  NETWORK_ERROR_MESSAGE,
  TIMEOUT_ERROR_MESSAGE,
  SERVER_ERROR_MESSAGE,
]);

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;

  constructor(kind: ApiErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }

  get retryable(): boolean {
    return this.kind === 'network' || this.kind === 'timeout' || this.kind === 'server';
  }
}

/** Mesaj metninden "tekrar denenebilir" hatayı ayırt eder (ErrorBanner yalnızca string alır). */
export function isRetryableMessage(message: string | null | undefined): boolean {
  if (!message) return false;
  return RETRYABLE_MESSAGES.has(message);
}
