import { createContext, useContext } from 'react';

/**
 * `Screen` bileşeni pull-to-refresh yeniden yükleme fonksiyonunu burada yayınlar;
 * `ErrorBanner` ağ/sunucu hatalarında bunu "Tekrar dene" butonuna bağlar.
 * Böylece her ekranda ayrı bağlantı yazmadan tutarlı bir yeniden deneme davranışı elde edilir.
 */
export const RetryContext = createContext<(() => void) | null>(null);

export function useScreenRetry(): (() => void) | null {
  return useContext(RetryContext);
}
