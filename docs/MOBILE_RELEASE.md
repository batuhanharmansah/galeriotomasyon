# Mobil yayın rehberi (iOS + Android)

Expo SDK 54 · EAS Build/Submit/Update · Bundle id: `com.galeriotomasyon.mobile` · Şema: `galeriotomasyon://`

## 1. Ön koşullar

- Apple Developer hesabı (99 USD/yıl) + App Store Connect'te uygulama kaydı.
- Google Play Console hesabı (25 USD tek sefer) + uygulama kaydı.
- Expo hesabı, `npm i -g eas-cli`, `eas login`. Proje zaten EAS'e bağlı (`app.json → extra.eas.projectId`).
- Canlı API alan adı **HTTPS** olmalı (düz HTTP üretimde reddedilir; bkz. §3).
- Gerçek logo: `docs/BRANDING.md`.

## 2. Profiller (`mobile/eas.json`)

| Profil | Amaç | Dağıtım | `APP_ENV` | API |
|--------|------|---------|-----------|-----|
| `development` | Dev client (iOS simülatör / Android APK) | internal | `development` | Env verilmez → Metro host'undan LAN IP otomatik (yalnız `__DEV__`) |
| `preview` | Test kullanıcıları (ad-hoc iOS / APK) | internal | `preview` | `EXPO_PUBLIC_API_URL` = staging (HTTPS) |
| `preview-simulator` | `preview` + iOS simülatör | internal | `preview` | aynı |
| `production` | Mağaza (App Store/TestFlight, Play AAB) | store | `production` | `EXPO_PUBLIC_API_URL` = canlı (HTTPS) |

Her profil `environment` alanıyla EAS'te barındırılan değişkenlere (`development|preview|production`) bağlanır.

### `REPLACE_WITH_*` alanları

`eas.json` içindeki `REPLACE_WITH_*` değerleri **yer tutucudur**; gerçek değerleri repoya yazmayın:

| Alan | Nerede | Nasıl verilir |
|------|--------|----------------|
| `REPLACE_WITH_PRODUCTION_API_DOMAIN` / `REPLACE_WITH_STAGING_API_DOMAIN` | `build.*.env.EXPO_PUBLIC_API_URL` | Gizli değil ama ortama özel. İki yol: (a) `eas.json`'da yerel olarak `https://api.sirketiniz.com` yazın (commit etmeyin / özel fork), veya (b) **EAS ortam değişkeni**: `eas env:create --environment production --name EXPO_PUBLIC_API_URL --value https://api.sirketiniz.com --visibility plaintext` ve `eas.json`'dan ilgili `env` satırını silin. |
| `REPLACE_WITH_APPLE_ID_EMAIL`, `..._APP_STORE_CONNECT_APP_ID`, `..._APPLE_TEAM_ID` | `submit.production.ios` | Kişisel/kurumsal kimlik: commit etmeyin. Tercih: App Store Connect **API anahtarı** (EAS credentials'ta saklanır, `eas credentials`) — o zaman yalnız `ascAppId` gerekir. Parola/app-specific password asla dosyaya yazılmaz. |
| `./secrets/google-play-service-account.json` | `submit.production.android` | Play Console → API erişimi → servis hesabı JSON'u. `mobile/secrets/` **git'e eklenmez** (`.gitignore`). CI'da EAS secret **file** olarak verin: `eas env:create --environment production --name GOOGLE_PLAY_KEY --type file --value ./secrets/google-play-service-account.json --visibility secret` ve yolu `$GOOGLE_PLAY_KEY` ile ilişkilendirin. |
| `EXPO_PUBLIC_SENTRY_DSN` | EAS env | `eas env:create --environment production --name EXPO_PUBLIC_SENTRY_DSN --value https://...@sentry.io/... --visibility sensitive`. Boşsa Sentry kapalı. |
| `SENTRY_AUTH_TOKEN` | EAS secret (yalnız kaynak harita yükleme için, opsiyonel) | `eas env:create --environment production --name SENTRY_AUTH_TOKEN --visibility secret` |

> `EXPO_PUBLIC_*` değişkenleri uygulama paketine **gömülür**; gizli anahtar koymayın. DSN ve API URL'si gizli değildir.

Üretim derlemesinden önce hızlı kontrol:

```bash
cd mobile && npm run check:release   # production env'inde REPLACE_WITH_ ve http:// var mı?
```

## 3. Yapılandırma güvenliği

- `src/config.ts`: release build'de `EXPO_PUBLIC_API_URL` **zorunlu** ve `https://` olmalı. Yoksa uygulama açılışta Türkçe bir "Uygulama yapılandırılmamış" ekranı gösterir ve hiçbir istek atmaz (sessizce yanlış sunucuya gitmez).
- `app.config.js`: `APP_ENV=preview|production` iken iOS ATS istisnası (`NSAllowsArbitraryLoads`) ve Android `usesCleartextTraffic` **kaldırılır**. Yalnız `development`/yerel `expo start` düz HTTP'ye izin verir.
- Sürümler `app.json`'da: `version` (kullanıcıya görünen), `ios.buildNumber`, `android.versionCode`. `eas.json → production.autoIncrement: true` (`appVersionSource: local`) build numaralarını EAS derlemede artırır; mağazaya yeni **sürüm** vermek için `version` değerini elle yükseltin (`1.0.0` → `1.0.1`).
- `runtimeVersion.policy = appVersion` + `updates.url`: OTA güncellemeler yalnız aynı `version` derlemelerine gider. Native kod/paket değişirse `version` yükseltin.

## 4. Build

```bash
cd mobile
npm ci

# Geliştirme
eas build --profile development --platform ios        # simülatör
eas build --profile development --platform android    # APK

# Test (iç dağıtım)
eas build --profile preview --platform all

# Mağaza
eas build --profile production --platform ios
eas build --profile production --platform android     # AAB (Play)
```

İlk iOS build'inde EAS sertifika/provisioning'i sizin için oluşturur (Apple girişi ister). Android'de EAS keystore üretir — **`eas credentials` ile yedeğini alın**, kaybedilirse Play'de güncelleme yayınlanamaz.

## 5. iOS: TestFlight → App Store

1. `eas build --profile production --platform ios`
2. `eas submit --profile production --platform ios --latest` (veya build bitince `--auto-submit`)
3. App Store Connect → TestFlight: işlem bitince (10–30 dk) dahili test grubu ekleyin, "Export Compliance" zaten `ITSAppUsesNonExemptEncryption=false`.
4. Mağaza kaydı için hazırlayın:
   - **Gizlilik Politikası URL'si**: `https://API_ALAN_ADINIZ/gizlilik` (taslak metni avukat onayından sonra yayınlayın).
   - **App Privacy** (veri toplama beyanı): iletişim bilgisi (e-posta, ad), kullanıcı kimliği, finansal bilgi (kullanıcının girdiği), tanılama (Sentry, PII kapalı), cihaz kimliği/push token.
   - **Hesap silme** (Guideline 5.1.1(v)): Daha → *Hesap & gizlilik* → *Hesabımı sil* (uygulama içinden, şifre onaylı). İnceleme notunda yolu belirtin.
   - **İnceleme hesabı**: gerçek veri içermeyen demo galeri + kullanıcı (Review Notes'a yazın). Süper admin hesabını vermeyin.
5. Review'a gönderin.

## 6. Android: Play iç test → üretim

1. `eas build --profile production --platform android` (AAB).
2. İlk yükleme **elle** yapılmalıdır (Play kuralı): Play Console → Test → Dahili test → yeni sürüm → AAB'yi yükleyin. Sonraki sürümler için `eas submit --profile production --platform android --latest` (servis hesabı gerekir; `track: internal`, `releaseStatus: draft`).
3. Dahili test kullanıcılarını (e-posta listesi) ekleyin, test bağlantısını paylaşın.
4. Mağaza kaydı: **Veri güvenliği** formu (e-posta, ad, finansal bilgi, tanılama; aktarım şifreli; silme talebi: uygulama içi + web), **Gizlilik Politikası URL'si**, **hesap silme URL'si** (`/gizlilik` içindeki talimat veya web panel → Hesabım).
5. Kapalı test (yeni kişisel hesaplarda 12+ test kullanıcısı / 14 gün şartı olabilir) → Üretim.

## 7. OTA güncelleme (EAS Update)

Yalnız JS/asset değişiklikleri için (native değişmediyse):

```bash
eas update --channel production --message "Düzeltme: ..."
```

`channel` değerleri build profilleriyle aynıdır. Geri alma: `eas update:rollback` veya önceki grubu yeniden yayınlayın.

## 8. Hata takibi (Sentry)

- Paket: `@sentry/react-native`. `EXPO_PUBLIC_SENTRY_DSN` boşsa **ve** `__DEV__`'de tamamen kapalı. PII gönderilmez (`sendDefaultPii: false`, istek başlık/gövdesi temizlenir, kullanıcı yalnız sayısal id ile).
- Kaynak haritası yükleme (okunabilir stack trace) için sonradan `npx @sentry/wizard -i reactNative` ve `SENTRY_AUTH_TOKEN` EAS secret'ı eklenmelidir; plugin otomatik eklenmedi çünkü token yokken build'i kırar.
- Doğrulama: preview build'de gizli bir test hatası fırlatıp Sentry'de göründüğünü kontrol edin.
- Backend karşılığı: `SENTRY_LARAVEL_DSN` (boşsa no-op).

## 9. Ağ hataları ve oturum

- Tüm istekler tek `apiFetch` üzerinden geçer: 30 sn zaman aşımı (yükleme 120 sn), tutarlı Türkçe hata (`İnternet bağlantısı kurulamadı…`, `Sunucu şu anda yanıt veremiyor…`).
- `ErrorBanner` ağ/zaman aşımı/5xx hatalarında **"Tekrar dene"** butonu gösterir (ekranın pull-to-refresh fonksiyonuna bağlanır); doğrulama (4xx) hatalarında göstermez.
- **401** → `AuthContext` yerel oturumu siler, "Oturumunuzun süresi doldu" mesajıyla giriş ekranına döner. Açılışta ağ yoksa oturum **silinmez**; "Bağlantı kurulamadı → Tekrar dene" ekranı çıkar.
- Render hataları: `ErrorBoundary` → "Bir şeyler ters gitti" ekranı + Sentry.

## 10. Yayın öncesi kontrol listesi

- [ ] `eas.json` production `EXPO_PUBLIC_API_URL` gerçek HTTPS alan adı; `npm run check:release` yeşil
- [ ] `EXPO_PUBLIC_SENTRY_DSN` EAS'te tanımlı
- [ ] `version` / `buildNumber` / `versionCode` doğru
- [ ] Gerçek logo ve ekran görüntüleri (BRANDING.md)
- [ ] Gizlilik/KVKK/Koşullar metinleri avukat onaylı; backend `.env`'de `LEGAL_*` dolu, `TERMS_VERSION` güncellendi
- [ ] Hesap silme + veri indirme gerçek cihazda denendi
- [ ] Ödeme/abonelik: mağaza kuralları gereği dijital abonelik satışı için IAP gereksinimi ayrıca değerlendirilmeli (ödeme bu fazın dışında)
- [ ] `npx tsc --noEmit`, `npx expo-doctor` temiz
