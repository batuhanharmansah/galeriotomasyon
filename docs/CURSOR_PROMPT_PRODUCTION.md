# Cursor Prompt — Galeri Otomasyon: Canlıya Hazırlık (ödeme hariç)

> Aşağıdaki metnin tamamını Cursor'a (Agent modu) tek mesaj olarak yapıştırın.

---

## ROL ve BAĞLAM

Sen kıdemli bir full-stack mühendisisin. Bu repo, Türkiye pazarına yönelik çok kiracılı (multi-tenant) bir **araç galerisi + muhasebe takip SaaS** ürünüdür.

- `backend/` → Laravel 13, PHP 8.3, Sanctum, Spatie Permission (team mode, `tenant_id`), MySQL. Hem `/api/v1/*` REST API'yi hem iki Blade paneli sunar: galeri paneli (`resources/views/panel.blade.php` + `public/js/panel-crud.js` + `resources/css/panel.css`) ve süper-admin paneli (`admin.blade.php`).
- `mobile/` → Expo SDK 54, React Native 0.81, TypeScript, managed workflow. API çağrıları `src/api.ts`, tema `src/theme.ts`.
- Web ve mobil **özellik olarak birebir eşit** ve eşit kalmalı. Bir özelliği birine eklersen diğerine de ekle.
- Yerelde MAMP MySQL çalışıyor (`127.0.0.1:8889`, bkz. `backend/.env`). Demo giriş: `owner@harmansah.test` / `Harmansah123`.

**Hedef:** Ürünü, ödeme entegrasyonu HARİÇ, müşteriye satılıp sunucuya alınabilecek profesyonel seviyeye getirmek. Aşağıdaki fazları sırayla yap.

## KESİN KURALLAR

1. **Ödeme/abonelik entegrasyonu YAPMA.** Tek istisna: `PaymentWebhookController` şu an imzasız stub; onu **fail-closed** yap (Faz 1.4).
2. Mevcut davranışı bozma. Her fazdan sonra doğrula: `cd backend && php artisan test`, `cd mobile && npx tsc --noEmit`, `node --check backend/public/js/panel-crud.js`.
3. Her faz ayrı bir git commit (Türkçe, açıklayıcı mesaj). Gizli anahtar/şifre/token'ı asla repoya koyma; `.env` commit'lenmez.
4. Para/bakiye hesabı yapan her yerde `DB::transaction` kullan; tutarlarda float yerine decimal mantığını koru.
5. Her yeni uç için tenant izolasyonu (`BelongsToTenant`), `permission:` middleware'i ve `FinancialVisibility::allowed()` ile finansal alan maskelemesini koru.
6. Web paneli tasarım dili mobille aynı (koyu lacivert + mor/indigo, token'lar `panel.css :root`). Yeni UI bu token'ları kullansın, sabit renk kodu yazma.
7. Emin olmadığın bir üründe karar gerekiyorsa varsayılan en güvenli seçeneği uygula ve `docs/DECISIONS.md` içine bir satır not düş.

---

## FAZ 1 — Güvenlik sertleştirme (backend)

1.1 **Seeder güvenliği** (`database/seeders/DatabaseSeeder.php`)
- `APP_ENV=production` iken varsayılan `admin@admin / Admin123` ASLA kurulmasın. Production'da `SUPER_ADMIN_EMAIL` ve `SUPER_ADMIN_PASSWORD` env'leri zorunlu olsun; yoksa seeder anlaşılır bir hatayla dursun. Şifre min. 12 karakter kontrolü yap.
- `HarmansahDemoSeeder` varsayılanı `false` olsun (`SEED_HARMANSAH_DEMO`), production'da çalışmayı reddetsin.

1.2 **Ortam şablonları**
- `.env.example`'ı güvenli varsayılanlarla güncelle ve `.env.production.example` ekle: `APP_ENV=production`, `APP_DEBUG=false`, `LOG_LEVEL=warning`, `SESSION_SECURE_COOKIE=true`, gerçek SMTP alanları (`MAIL_MAILER=smtp`), `QUEUE_CONNECTION=database`, `CACHE_STORE`, `SANCTUM_STATEFUL_DOMAINS`, `SENTRY_LARAVEL_DSN`, `SUPER_ADMIN_*`. Açıklayıcı Türkçe yorumlar ekle.
- Production'da `APP_DEBUG=true` ise uygulama açılışta uyarı loglasın.

1.3 **Rate limiting + CORS + güvenlik başlıkları**
- `AppServiceProvider/bootstrap` içinde `RateLimiter` tanımla: genel API `api` limiti (kullanıcı/IP başına dk. 120), yazma uçları için daha sıkı, `login` mevcut limiti koru, dosya yükleme uçları için ayrı limit. Tüm `/v1` grubuna uygula. 429'da JSON Türkçe mesaj dön.
- `config/cors.php` ekle: izinli origin'ler env'den (`CORS_ALLOWED_ORIGINS`), mobil için gerekenler, credentials politikası net olsun.
- Güvenlik başlığı middleware'i: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HTTPS'te `Strict-Transport-Security`, panel sayfaları için makul bir `Content-Security-Policy` (inline `onclick` kullanan panel JS'ini bozmadan; gerekirse `'unsafe-inline'` ile başla, TODO bırak).

1.4 **Ödeme webhook'unu fail-closed yap** (`Webhooks/PaymentWebhookController.php`)
- Yapılandırılmış imza sırrı yoksa (`PAYMENT_WEBHOOK_SECRET` boş) uç **503/404** dönsün ve hiçbir aboneliği değiştirmesin. Sır varsa HMAC (`hash_equals`) doğrulaması yapılsın; geçersiz imza 401. Gerçek sağlayıcı entegrasyonu için `// TODO(payment)` bırak. Test yaz.

1.5 **Genel sertleştirme taraması**
- Tüm controller'larda mass-assignment, `exists:` kurallarının tenant'a kapsamlı olması (başka tenant'ın `contact_id`/`treasury_account_id` kullanılamaması), dosya yükleme MIME/boyut kontrolleri, `storage` public erişimi, audit log'da hassas veri olup olmadığı. Bulduğun açıkları düzelt, listesini `docs/SECURITY_REVIEW.md`'ye yaz.

## FAZ 2 — Otomatik testler (backend)

PHPUnit/Pest ile `tests/Feature` altında, SQLite in-memory veya test DB'siyle, factory'ler yazarak:
- **Tenant izolasyonu:** A tenant'ı B'nin araç/cari/kasa kayıtlarını göremez/değiştiremez (her ana kaynak için).
- **RBAC + finansal maskeleme:** `financials.view` olmayan kullanıcıda tüm tutar alanları `null` ve yazma girişimi 422/403 (araç, cari, masraf, çek/senet, kredi, personel, ortak, bütçe, ürün, teklif, demirbaş).
- **Para akışı:** gider oluştur/güncelle/sil → kasa `current_balance` ve `TreasuryMovement` senkron; araç satışı + iptali (araç `in_stock`'a döner, kasa hareketi geri alınır); kredi taksiti ödeme; kasa transferi; cari hareket + **risk limiti `block`** davranışı (422), `warn`'da geçer.
- **Yenilenen işlemler:** `RecurringTransactionRunner::runDue` (günlük/haftalık/aylık/yıllık/`once`, `end_date` sonrası pasifleşme, çift üretim olmaması).
- **Belgeler:** araç ve çek/senet belge yükleme (geçerli/geçersiz MIME, limit, silme).
- **Auth:** login rate limit, askıya alınmış tenant erişimi, süper-admin uçları yetkisiz erişime kapalı.
- **Webhook fail-closed** testi.
Hedef: kritik para akışlarında anlamlı kapsam; `php artisan test` yeşil. Ayrıca `.github/workflows/ci.yml` ekle: PHP 8.3, composer cache, `php artisan test`, `vendor/bin/pint --test` (varsa), mobil için `npm ci && npx tsc --noEmit`.

## FAZ 3 — Sayfalama ve veri bütünlüğü

- Backend: tüm liste uçları `?per_page=` (varsayılan 25, **maks. 100**) ve `?page=`'i desteklesin; arama için `?q=` tutarlı olsun. Şu an `paginate(25)` sabit olan yerleri (örn. `ContactController@index`) düzelt. Yanıt formatı değişmesin.
- Mobil: `useResource` benzeri bir `usePaginatedResource` ekle; Cariler, Araçlar, Masraflar, Çek/Senet, Araç Satışları, Personel, Ürünler, Teklifler, Demirbaşlar listelerinde sonsuz kaydırma (`onEndReached`) + "daha fazla yükleniyor" göstergesi. `per_page=100` sabit çağrılarını kaldır. Picker modallerinde (`EntityPickerModal`) sunucu tarafı arama kullan.
- Web: aynı listeler için "Daha fazla yükle"/sayfa numaraları ekle (mevcut tablo yapısını bozmadan).

## FAZ 4 — Mobil yayın hazırlığı

- **Yapılandırma:** production API URL'si `EXPO_PUBLIC_API_URL` ile gelsin (`eas.json` her profil için `env`), `src/config.ts` production'da yoksa açık hata versin. `app.json`'da `version`, `ios.buildNumber`, `android.versionCode`, izin açıklamaları (kamera/galeri/dosya, Türkçe), `scheme`, `updates` ayarlarını düzenle. Bundle id `com.galeriotomasyon.mobile` kalsın ya da `docs/DECISIONS.md`'ye gerekçeyle değiştir.
- **Marka görselleri:** Expo varsayılan `icon.png`, `adaptive-icon.png`, `splash-icon.png`, `favicon.png` yerine profesyonel yer tutucu üret (mor/indigo gradient zemin üzerinde "G" monogramı; 1024×1024 icon, adaptive foreground, splash) ve `app.json` splash arka planını `#0b1020` yap. Kullanıcı sonra gerçek logoyla değiştirebilsin diye `docs/BRANDING.md`'de ölçüleri yaz.
- **Hata takibi:** `sentry-expo`/`@sentry/react-native` entegre et (DSN env'den, development'ta kapalı), global `ErrorBoundary`, kullanıcıya Türkçe "Bir şeyler ters gitti" ekranı. Backend için `sentry/sentry-laravel` ekle (DSN boşsa no-op).
- **Hesap silme (App Store/Play zorunluluğu):** Ayarlar/Daha ekranına "Hesabımı sil" akışı + backend `DELETE /v1/me` (sahip rolünde tenant verisi için net uyarı, onay için şifre iste, audit log). Web panelinde de aynı.
- **EAS:** `eas.json` içindeki `REPLACE_WITH_*` alanlarını env/secret'a bağla, dokümante et (`docs/MOBILE_RELEASE.md`: development/preview/production build, TestFlight/Play iç test adımları).
- Çevrimdışı/ağ hatası: tüm ekranlarda tutarlı hata + "Tekrar dene" butonu, token süresi dolunca (401) otomatik oturum kapatıp girişe yönlendirme.

## FAZ 5 — Hukuki ve uyum (KVKK)

- Türkçe, avukat onayı gerektiren **taslak** metinler: Gizlilik Politikası, KVKK Aydınlatma Metni, Kullanım Koşulları, Çerez bildirimi (`resources/views/legal/*.blade.php`, herkese açık `/gizlilik`, `/kvkk`, `/kullanim-kosullari` rotaları). Her sayfanın başına "Taslaktır, yayın öncesi hukuki incelemeden geçirin" notu koy.
- Web giriş sayfası altbilgisine ve mobil giriş/Daha ekranına bu bağlantıları ekle. İlk girişte kullanım koşulları kabulü (zaman damgası + sürüm ile `users`/pivot'a kayıt).
- Kişisel veri dışa aktarma: kullanıcı kendi verisini JSON olarak indirebilsin (`GET /v1/me/export`), tenant sahibi için tenant verisi dışa aktarımı (Excel/ZIP) komutu: `php artisan galeri:export-tenant {id}`.
- Audit log saklama süresi ve temizleme komutu (`galeri:prune-audit-logs`), scheduler'a ekle.

## FAZ 6 — Operasyon: yedek, izleme, zamanlanmış işler

- **Scheduler:** `routes/console.php` zaten `galeri:generate-recurring-transactions`'ı saatlik çalıştırıyor; günlük DB yedeği, audit log temizliği ve `queue:prune-failed` ekle.
- **Yedek:** `spatie/laravel-backup` (veya `mysqldump` tabanlı komut) ile günlük DB + `storage/app/public` yedeği, rotasyon (14 gün), başarısızlıkta e-posta/Sentry bildirimi. Geri yükleme adımlarını `docs/OPERATIONS.md`'ye yaz ve bir geri yükleme testi yap.
- **Sağlık ucu:** `GET /up` (Laravel varsayılanı) + `GET /api/health` (DB, cache, queue, storage yazılabilirliği; hassas bilgi sızdırma). Uptime izleme için dokümante et.
- **Loglama:** production'da `daily` kanal + Sentry; PII/şifre/token loglanmasın.
- `php artisan galeri:sync-rbac` komutunun her deploy'da çalışması gerektiğini deploy dokümanına yaz (yeni izinler mevcut tenant rollerine yansısın).

## FAZ 7 — Web panel kalite ve erişilebilirlik

- Panelin tamamını (login, dashboard, 25+ sayfa, tüm modallar, `admin` paneli) tarayıcıda gez; koyu temada kontrast/okunabilirlik, taşan tablolar, mobil genişlikte sidebar, boş durumlar, yüklenme ve hata durumlarını düzelt. WCAG AA kontrast hedefle.
- Klavye erişimi (modal focus trap, Esc ile kapanma, `aria-*`), form doğrulama mesajlarının alan bazında gösterilmesi (API 422 hatalarını ilgili inputun altına yaz), çift tıklama ile çift kayıt engeli (butonu kaydet sırasında devre dışı bırak).
- `public/js/panel-crud.js` (4800+ satır tek dosya) için: en azından modül bazlı bölme planı (`docs/DECISIONS.md`) ve ortak yardımcıları (`api`, modal, tablo) sadeleştirme; davranış değiştirmeden. Production Vite build'i (`npm run build`) güncel tutulup `public/build` commit'lenecek.
- Türkçe metin/yazım denetimi (web + mobil), tarih/para biçimleri `tr-TR`.

## FAZ 8 — Dağıtıma hazırlık (sunucuya atmadan önce)

- `Dockerfile` (php-fpm 8.3 + gerekli eklentiler), `docker-compose.prod.yml` (app, nginx, mysql, queue worker, scheduler), `deploy/nginx.conf` (HTTPS yönlendirme, gzip, statik cache, `client_max_body_size` ≥ 20M), `deploy/supervisor.conf` (queue worker), cron satırı (`* * * * * php artisan schedule:run`). Alternatif olarak klasik VPS (Ubuntu + nginx + php-fpm) için `docs/DEPLOY_VPS.md` adım adım rehber.
- `deploy.sh`: `composer install --no-dev -o`, `php artisan migrate --force`, `galeri:sync-rbac`, `config:cache`, `route:cache`, `view:cache`, `storage:link`, kuyruk yeniden başlatma.
- `docs/DEPLOY_CHECKLIST.md`: alan adı + SSL (Let's Encrypt), `.env.production` doldurma, süper admin oluşturma, ilk tenant açma, mobil `EXPO_PUBLIC_API_URL`, yedek testi, uptime monitörü, Sentry doğrulaması, "go-live" kontrol listesi.
- `README.md`'yi baştan yaz: mimari özeti, yerel kurulum (MAMP dahil), test çalıştırma, ortam değişkenleri tablosu, rol/izin matrisi.

---

## ÇIKTI BEKLENTİSİ

Bitirdiğinde şunları raporla: (1) her fazda yapılanlar ve commit hash'leri, (2) `php artisan test`, `tsc --noEmit`, `node --check` sonuçları, (3) yapamadığın/karar gerektiren maddeler (`docs/DECISIONS.md`), (4) sunucuya almak için kullanıcının yapması gereken manuel adımlar (alan adı, SMTP, Apple/Google hesapları, Sentry DSN, gerçek logo).
