/**
 * Dinamik Expo yapılandırması: app.json taban alınır, derleme profiline göre güvenlik ayarları sıkılaştırılır.
 *
 * - `APP_ENV=preview|production` (eas.json → build.<profil>.env): düz HTTP (cleartext / ATS istisnası) KAPATILIR.
 *   Üretim API'si yalnızca HTTPS olmalıdır (App Store / Play incelemesi + güvenlik).
 * - `APP_ENV` yoksa veya `development`: yerel geliştirme için (LAN IP, http) izin verilir.
 */
module.exports = ({ config }) => {
  const appEnv = process.env.APP_ENV;
  const secureOnly = appEnv === 'preview' || appEnv === 'production';

  if (!secureOnly) {
    return config;
  }

  const ios = { ...(config.ios ?? {}) };
  const infoPlist = { ...(ios.infoPlist ?? {}) };
  delete infoPlist.NSAppTransportSecurity;
  ios.infoPlist = infoPlist;

  const android = { ...(config.android ?? {}), usesCleartextTraffic: false };

  return { ...config, ios, android };
};
