# GaleriERP

Oto galeri yönetimi, muhasebe ve fiyat teklifi için çok kiracılı (multi-tenant) SaaS.
Tek bir Laravel API'si üç istemciye hizmet verir:

| İstemci | Konum | Açıklama |
|---------|-------|----------|
| REST API (`/api/v1`) | `backend/` | Laravel 13, Sanctum (Bearer token), Spatie Permission |
| Web panel (`/`) ve süper admin (`/admin`) | `backend/resources/views`, `backend/public/js/panel-crud.js` | Blade + vanilla JS; `public/build` (Vite) repoda commit'lidir |
| Mobil uygulama | `mobile/` | Expo / React Native (TypeScript) |

Ödeme sağlayıcı entegrasyonu henüz **yoktur**; webhook ucu `PAYMENT_WEBHOOK_SECRET` boşken 503 (fail-closed) döner.

## İçindekiler

1. [Mimari özeti](#mimari-özeti)
2. [Depo yapısı](#depo-yapısı)
3. [Yerel kurulum (MAMP dahil)](#yerel-kurulum-mamp-dahil)
4. [Test çalıştırma](#test-çalıştırma)
5. [Ortam değişkenleri](#ortam-değişkenleri)
6. [Rol / izin matrisi](#rol--izin-matrisi)
7. [Zamanlanmış görevler ve kuyruk](#zamanlanmış-görevler-ve-kuyruk)
8. [Dağıtım](#dağıtım)

## Mimari özeti

```
 Mobil (Expo)  ─┐
 Web panel     ─┼─►  nginx ─► php-fpm ─► Laravel API (/api/v1) ─► MySQL 8
 Süper admin   ─┘                         │
                                          ├─ queue:work  (database kuyruğu)
                                          └─ schedule:run (hatırlatma, tekrarlayan işlem, log temizliği)
```

**Katmanlar (`backend/app`)**

| Katman | Yer | Sorumluluk |
|--------|-----|------------|
| Arayüz (HTTP) | `Http/Controllers/Api/V1`, `Http/Middleware`, `routes/` | İstek doğrulama, yetki middleware'i, JSON yanıt |
| Uygulama / alan servisleri | `Services/` | `VehicleSaleService`, `TenantProvisioningService`, `RbacBootstrapper`, `FinancialPeriodReportBuilder`, `AuditLogger`, … |
| Alan modeli | `Models/`, `Models/Concerns/BelongsToTenant` | Eloquent modelleri + otomatik kiracı kapsamı (global scope) |
| Altyapı | `Console/Commands`, `Providers`, `config/` | Artisan komutları, rate limiter'lar, dosya depolama |

**Çok kiracılılık**

- Her iş verisi `tenant_id` taşır; `BelongsToTenant` global scope'u sorguları aktif kiracıya kısıtlar.
- İstemci her kiracı isteğinde `X-Tenant-Id` başlığı gönderir; `ResolveTenant` middleware'i üyeliği, askı durumunu (`suspended_at`) ve abonelik durumunu (`trialing`/`active`) doğrular.
- Roller kiracı bazlıdır (Spatie "teams"; `owner` ve `staff` her kiracıda ayrı oluşturulur). Kullanıcıya ayrıca doğrudan izin atanabilir.
- Süper admin (`users.is_super_admin`) `Gate::before` ile tüm yetkileri geçer ve `/api/v1/admin/*` uçlarını kullanır.

**Güvenlik özeti**: giriş için 8/dk, genel API için 120/dk, yazma için 60/dk, yükleme için 20/dk rate limit; `SecurityHeaders` middleware'i (HSTS, CSP, X-Frame-Options, …); yüklemelerde MIME/boyut doğrulaması (fotoğraf ≤ 8 MB, belge ≤ 15 MB); denetim günlüğü (`AuditLogger`). Ayrıntı: [`docs/SECURITY_REVIEW.md`](docs/SECURITY_REVIEW.md), kararlar: [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Depo yapısı

```
backend/                  Laravel uygulaması (API + web panel)
  Dockerfile              php-fpm 8.3 imajı (app / web hedefleri)
  .env.example            yerel şablon
  .env.production.example production şablonu
mobile/                   Expo uygulaması
deploy/
  nginx.conf              nginx (HTTPS yönlendirme, gzip, statik cache, 20M upload)
  supervisor.conf         queue worker (VPS)
  deploy.sh               dağıtım betiği (VPS veya --docker)
docker-compose.prod.yml   app, nginx, mysql, queue, scheduler
docs/                     dağıtım rehberi, kontrol listesi, kararlar, güvenlik
```

## Yerel kurulum (MAMP dahil)

### Gereksinimler

- PHP **≥ 8.3** (`pdo_mysql`, `mbstring`, `exif`, `pcntl`, `bcmath`, `gd`, `zip`, `intl`, `pdo_sqlite` — testler için)
- Composer 2, Node 20+ (yalnızca panel CSS/JS'i yeniden derlemek için)
- MySQL 8 — **MAMP** ile veya yerel kurulumla

### MAMP ile (macOS)

1. MAMP'te **PHP 8.3**'ü seçin (Preferences → PHP) ve MySQL'i başlatın (varsayılan port **8889**, kullanıcı `root`, parola `root`).
2. Terminalde MAMP'in PHP'sini kullanın:
   ```bash
   export PATH="/Applications/MAMP/bin/php/php8.3.x/bin:$PATH"   # x = kurulu sürüm
   php -v    # 8.3.x olmalı
   ```
3. Veritabanını oluşturun (phpMyAdmin veya CLI):
   ```bash
   /Applications/MAMP/Library/bin/mysql80/bin/mysql -h127.0.0.1 -P8889 -uroot -proot \
     -e "CREATE DATABASE galeri_saas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```
4. Uygulamayı kurun:
   ```bash
   cd backend
   composer install
   cp .env.example .env          # DB_PORT=8889, DB_USERNAME=root, DB_PASSWORD=root hazır gelir
   php artisan key:generate
   php artisan migrate
   php artisan db:seed           # standart plan + süper admin (admin@admin / Admin123 — yalnızca yerel)
   php artisan storage:link
   ```
5. Çalıştırın:
   ```bash
   composer serve                # http://localhost:8000  (0.0.0.0'da dinler; telefon testi için)
   # veya hepsi birlikte (sunucu + kuyruk + log + vite):
   composer dev
   ```
   Panel: `http://localhost:8000/`, süper admin: `http://localhost:8000/admin`, sağlık: `http://localhost:8000/up`.

> MAMP'in Apache'sini kullanacaksanız document root'u `backend/public` yapın; en basit yol `composer serve`'dür.
> Yerel `.env` için isteğe bağlı: `SEED_HARMANSAH_DEMO=true` demo veri yükler (**production'da asla**).

Tek komutla ilk kurulum: `composer setup` (`.env` kopyalar, anahtar üretir, migrate eder, `npm install` + `npm run build`).

### Panel varlıkları (Vite)

`backend/public/build` repoda commit'lidir. CSS/JS değiştirirseniz:

```bash
cd backend && npm install && npm run build   # çıktıyı commit edin
```

### Mobil

```bash
cd mobile && npm install && npm start        # expo start --lan
```

Geliştirmede API adresi Expo host'undan türetilir (`mobile/src/config.ts`; port 8000).
Production build için `EXPO_PUBLIC_API_URL=https://api.ornek.com` verin (sonunda `/` ve `/api` olmadan);
release build'de değişken yoksa/`https` değilse uygulama açık bir yapılandırma hatası gösterir.
Profiller, EAS secret'ları, TestFlight/Play iç test adımları: [`docs/MOBILE_RELEASE.md`](docs/MOBILE_RELEASE.md) · marka görselleri: [`docs/BRANDING.md`](docs/BRANDING.md).

## Test çalıştırma

Testler bellek içi SQLite kullanır (`backend/phpunit.xml`); MySQL gerekmez.

```bash
cd backend
composer test                 # config:clear + php artisan test
php artisan test --filter=PaymentWebhookTest
./vendor/bin/pint --test      # kod stili (Laravel Pint)

cd ../mobile
npx tsc --noEmit              # tip denetimi
```

## Ortam değişkenleri

Şablonlar: [`backend/.env.example`](backend/.env.example) (yerel) ve [`backend/.env.production.example`](backend/.env.production.example).
**Gerçek `.env` dosyaları git'e girmez** (`backend/.gitignore`); sırları yalnızca sunucuda/parola yöneticisinde tutun.

| Değişken | Yerel varsayılan | Production | Açıklama |
|----------|------------------|------------|----------|
| `APP_ENV` | `local` | `production` | Ortam; production'da seeder ve güvenlik kontrolleri sıkılaşır |
| `APP_DEBUG` | `true` | **`false`** | `true` ise production'da uyarı loglanır |
| `APP_KEY` | `key:generate` | **zorunlu**, bir kez üretilir | Şifreleme anahtarı; kaybolursa şifreli veri çözülemez |
| `APP_URL` | `http://localhost:8000` | `https://api.ornek.com` | Mutlak URL'ler |
| `APP_LOCALE` / `APP_FALLBACK_LOCALE` | `tr` | `tr` | Dil |
| `LOG_CHANNEL` / `LOG_STACK` / `LOG_LEVEL` | `stack` / `single` / `debug` | `stack` / `daily` / `warning` | Günlükleme |
| `DB_CONNECTION` | `mysql` | `mysql` | Veritabanı sürücüsü |
| `DB_HOST` / `DB_PORT` | `127.0.0.1` / `8889` (MAMP) | `127.0.0.1` / `3306` (Docker: `mysql`, otomatik) | MySQL adresi |
| `DB_DATABASE` | `galeri_saas` | `galeri_saas` | Veritabanı adı |
| `DB_USERNAME` / `DB_PASSWORD` | `root` / `root` | **zorunlu** | Production'da `root` kullanmayın |
| `DB_ROOT_PASSWORD` | — | Docker'da zorunlu | Yalnızca `docker-compose.prod.yml` (mysql konteyneri) |
| `DB_QUEUE_RETRY_AFTER` | `90` | `90` | Kuyruk `retry_after`; worker `--timeout` değerinden büyük olmalı |
| `SESSION_DRIVER` / `SESSION_LIFETIME` | `database` / `120` | `database` / `120` | Oturum |
| `SESSION_ENCRYPT` | `false` | `true` | Oturum şifreleme |
| `SESSION_DOMAIN` | `null` | `.ornek.com` | Çerez alan adı |
| `SESSION_SECURE_COOKIE` | `false` | `true` | Yalnızca HTTPS çerezi |
| `QUEUE_CONNECTION` | `database` | `database` | Kuyruk sürücüsü (worker gerekir) |
| `CACHE_STORE` | `database` | `database` | Önbellek (dashboard önbelleği dahil) |
| `FILESYSTEM_DISK` | `local` | `local` (veya `s3`) | Dosya diski |
| `AWS_*` | boş | S3 kullanılıyorsa | Nesne depolama |
| `MAIL_MAILER` / `MAIL_HOST` / `MAIL_PORT` | `log` / `127.0.0.1` / `2525` | `smtp` / gerçek SMTP / `587` | Hatırlatma e-postaları |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | `null` | **zorunlu** | SMTP kimliği |
| `MAIL_FROM_ADDRESS` / `MAIL_FROM_NAME` | `noreply@example.com` / `${APP_NAME}` | gerçek gönderen | Gönderen |
| `CORS_ALLOWED_ORIGINS` | `*` | panel/admin origin listesi (virgülle) | `supports_credentials=false`; production'da `*` kullanmayın |
| `SANCTUM_STATEFUL_DOMAINS` | `localhost,127.0.0.1` | panel/admin alan adları | Sanctum stateful alanlar |
| `SENTRY_LARAVEL_DSN` | boş | opsiyonel | Boşsa no-op (`sentry/sentry-laravel` kurulu; PII kapalı — `config/sentry.php`) |
| `TERMS_VERSION` | `2026-11-23-taslak` | hukuki onaydan sonra güncel sürüm | Kullanım Koşulları/KVKK sürümü; değişince kullanıcılar girişte yeniden onay verir |
| `LEGAL_COMPANY_NAME` / `LEGAL_COMPANY_ADDRESS` / `LEGAL_MERSIS_NO` / `LEGAL_CONTACT_EMAIL` / `LEGAL_KEP_ADDRESS` | `[...]` yer tutucu | **doldurun** | `/gizlilik`, `/kvkk`, `/kullanim-kosullari` taslak sayfalarındaki veri sorumlusu bilgileri |
| `PAYMENT_WEBHOOK_SECRET` | boş | boş (entegrasyona kadar) | `X-Payment-Signature` HMAC-SHA256 sırrı; boşsa uç 503 |
| `REGISTRATION_FEE_DEFAULT_AMOUNT` | `1000` | `1000` | Galeri başı kayıt ücreti referansı (TRY) — `config/galeri.php` |
| `STANDARD_PLAN_PRICE_MONTHLY` | `1000` | `1000` | Standard plan aylık ücreti (TRY) |
| `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` / `SUPER_ADMIN_NAME` | `admin@admin` / `Admin123` / `Admin` | **zorunlu**, parola ≥ 12 karakter, `admin@admin` reddedilir | `db:seed` süper adminini belirler |
| `SEED_HARMANSAH_DEMO` | `false` | **`false`** | `true` demo veri yükler; production'da seeder reddeder |
| `DASHBOARD_CACHE_TTL` | `90` | `90` | Dashboard önbellek süresi (sn) |
| `AUDIT_LOG_RETENTION_DAYS` | `365` | `365` | `galeri:prune-audit-logs` saklama süresi (gün) |
| `REMINDER_NOTIFY_DAYS_BEFORE` | `14` | `14` | Vadeden kaç gün önce bildirim zamanı kurulur |
| `VEHICLE_REMINDER_HORIZON_DAYS` | `120` | `120` | Araç hatırlatma ufku (gün) |
| `BCRYPT_ROUNDS` | `12` | `12` | Parola hash maliyeti |
| `EXPO_PUBLIC_API_URL` | — | `https://api.ornek.com` | **Mobil** build değişkeni (backend `.env` değil); release'te zorunlu + HTTPS |
| `EXPO_PUBLIC_SENTRY_DSN` | — | opsiyonel | **Mobil** Sentry DSN (EAS env); boşsa/`__DEV__`'de kapalı |

## Rol / izin matrisi

İzinler `App\Services\RbacBootstrapper::PERMISSIONS` içinde tanımlıdır (toplam 31). Her kiracı oluşturulduğunda (`ensureRolesForTenant`)
iki rol üretilir; sahip `owner` rolünü alır. Yeni izin eklendiğinde `php artisan galeri:sync-rbac` (deploy betiği çalıştırır) tüm kiracıları günceller.

| Rol | Kapsam |
|-----|--------|
| **Süper admin** (`is_super_admin`) | Platform yöneticisi; `Gate::before` ile tüm izinleri geçer. Kiracı açma/askıya alma, kayıt ücreti ve abonelik yönetimi (`/api/v1/admin/*`). Kiracı rolü değildir. |
| **`owner`** | Galeri sahibi — **31 izin**in tamamı. Yetkileri rol üzerinden tanımlıdır; `users.manage` ile değiştirilemez. |
| **`staff`** | Varsayılan personel — **16 izin**: günlük operasyon (araç, satış, cari, gider, çek/senet, kredi, çalışan) ve ortak görüntüleme. Maliyet/kâr (`financials.view`), kasa, rapor, denetim günlüğü, analiz, teklif, ürün, demirbaş ve kullanıcı yönetimi **yok**. |

`owner` kullanıcısı `users.manage` ile `staff` (ve diğer üyelere) rol dışında **doğrudan izin** atayabilir
(`PATCH /api/v1/tenant-members/{user}`; yalnızca yukarıdaki listeden).

| İzin | Açıklama | `owner` | `staff` |
|------|----------|:------:|:------:|
| `dashboard.view` | Gösterge paneli, arama, kur, gün sonu, yaklaşan vadeler | ✅ | ✅ |
| `financials.view` | Maliyet/kâr/finansal tutarları görme (araç, satış, rapor) | ✅ | — |
| `vehicles.view` | Araç ve ilgili belge/fotoğraf/bakım listeleme | ✅ | ✅ |
| `vehicles.manage` | Araç, fotoğraf, belge, bakım ekle/düzenle/sil | ✅ | ✅ |
| `vehicle_sales.view` | Araç satışlarını görüntüleme | ✅ | ✅ |
| `vehicle_sales.manage` | Araç satışı kaydetme/düzenleme | ✅ | ✅ |
| `contacts.view` | Cari/kişi kayıtlarını görüntüleme | ✅ | ✅ |
| `contacts.manage` | Cari/kişi ve hareket yönetimi | ✅ | ✅ |
| `treasury.view` | Kasa/banka, dijital cüzdan, bütçe, tekrarlayan işlem görüntüleme | ✅ | — |
| `treasury.manage` | Kasa hareketi, transfer, bütçe, tekrarlayan işlem yönetimi | ✅ | — |
| `expenses.view` | Giderleri görüntüleme | ✅ | ✅ |
| `expenses.manage` | Gider ekleme/düzenleme | ✅ | ✅ |
| `instruments.view` | Çek/senet görüntüleme | ✅ | ✅ |
| `instruments.manage` | Çek/senet yönetimi | ✅ | ✅ |
| `loans.view` | Kredi/taksit görüntüleme | ✅ | ✅ |
| `loans.manage` | Kredi/taksit yönetimi | ✅ | ✅ |
| `employees.view` | Çalışanları görüntüleme | ✅ | ✅ |
| `employees.manage` | Çalışan ve maaş ödemesi yönetimi | ✅ | ✅ |
| `reports.view` | Raporları görüntüleme | ✅ | — |
| `reports.export` | Rapor PDF/Excel dışa aktarma | ✅ | — |
| `audit_logs.view` | Denetim günlüğü | ✅ | — |
| `analytics.view` | Karşılaştırmalı analiz (ayrıca `financials.view` ister) | ✅ | — |
| `users.manage` | Galeri kullanıcıları ve doğrudan izin atama | ✅ | — |
| `partners.view` | Ortakları görüntüleme | ✅ | ✅ |
| `partners.manage` | Ortak yönetimi | ✅ | — |
| `fixed_assets.view` | Demirbaşları görüntüleme | ✅ | — |
| `fixed_assets.manage` | Demirbaş yönetimi | ✅ | — |
| `products.view` | Ürün/stok görüntüleme | ✅ | — |
| `products.manage` | Ürün/stok yönetimi | ✅ | — |
| `quotes.view` | Fiyat tekliflerini görüntüleme | ✅ | — |
| `quotes.manage` | Fiyat teklifi oluşturma/düzenleme | ✅ | — |

Notlar:

- `analytics.view` uçları ayrıca `financials.view` ister; mali rapor PDF/Excel uçları `reports.export` + `financials.view` ister.
- `financials.view` olmayan kullanıcıya maliyet/kâr alanları yanıtta gizlenir (`FinancialVisibility`).
- Personelin yetkisini genişletmek için kod değiştirmek yerine doğrudan izin atayın; varsayılanı değiştirecekseniz `RbacBootstrapper` ve bu tabloyu birlikte güncelleyip `galeri:sync-rbac` çalıştırın.

## Zamanlanmış görevler ve kuyruk

| Komut | Sıklık | Amaç |
|-------|--------|------|
| `galeri:dispatch-reminders` | saatlik | Vade/araç muayene hatırlatmaları (e-posta + Expo push) |
| `galeri:generate-recurring-transactions` | saatlik | Tekrarlayan işlemleri üretir |
| `galeri:prune-audit-logs` | günlük 03:10 | `AUDIT_LOG_RETENTION_DAYS`'ten eski denetim kayıtlarını siler |

Diğer komutlar: `galeri:sync-rbac`, `galeri:make-super-admin {email}`, `galeri:export-tenant {id} [--with-files] [--path=]` (galeri verisini ZIP/JSON olarak dışa aktarır — KVKK taşınabilirlik / veri iadesi).
Production'da `* * * * * php artisan schedule:run` (cron) ve `queue:work` (Supervisor) gerekir; Docker'da `scheduler` ve `queue` konteynerleri bunları üstlenir.

## Hukuki / KVKK

- Herkese açık **taslak** sayfalar: `/gizlilik`, `/kvkk`, `/kullanim-kosullari`, `/cerez` (`resources/views/legal`). Yayın öncesi avukat incelemesi ve `LEGAL_*` doldurulması şart.
- İlk girişte (ve `TERMS_VERSION` değişince) koşul onayı: web diyaloğu + mobil ekran; `users.terms_accepted_at/terms_version`.
- Kullanıcı hakları: `GET /api/v1/me/export` (kişisel veri JSON), `DELETE /api/v1/me` (şifre onaylı hesap silme; tek sahibi olduğu galeri için açık onay), web: *Hesabım*, mobil: *Daha → Hesap & gizlilik*.

## Dağıtım

| Doküman | İçerik |
|---------|--------|
| [`docs/DEPLOY_VPS.md`](docs/DEPLOY_VPS.md) | Ubuntu + nginx + php-fpm + MySQL + Supervisor + cron adım adım; yedek ve geri alma |
| [`docs/OPERATIONS.md`](docs/OPERATIONS.md) | Zamanlanmış işler, `galeri:backup-database` + geri yükleme, `/api/health` uptime izleme, loglama/PII, her dağıtımda `galeri:sync-rbac` |
| [`docs/DEPLOY_CHECKLIST.md`](docs/DEPLOY_CHECKLIST.md) | Alan adı/SSL, `.env`, süper admin, ilk kiracı, mobil URL, yedek testi, izleme, go-live |
| [`docker-compose.prod.yml`](docker-compose.prod.yml) | `app` (php-fpm), `nginx`, `mysql`, `queue`, `scheduler` |
| [`deploy/deploy.sh`](deploy/deploy.sh) | `composer install --no-dev -o` → `migrate --force` → `galeri:sync-rbac` → `config/route/view:cache` → `storage:link` → `queue:restart` |

Hızlı başlangıç (VPS): `./deploy/deploy.sh --pull --maintenance` — Docker: `./deploy/deploy.sh --docker`.
Sağlık uçları: `GET /up` (canlılık), `GET /api/health` (DB/cache/kuyruk/depolama; 503 = sorun).
