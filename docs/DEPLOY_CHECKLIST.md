# Dağıtım kontrol listesi (go-live)

Kurulum adımları için: [`DEPLOY_VPS.md`](DEPLOY_VPS.md) (VPS) veya `docker-compose.prod.yml` (Docker).
Ödeme entegrasyonu kapsam dışıdır; `PAYMENT_WEBHOOK_SECRET` boş kalırsa webhook ucu 503 döner (bilinçli, fail-closed).

## 1. Alan adı ve DNS

- [ ] API/panel için alan adı satın alındı (örn. `api.ornek.com`, `panel.ornek.com`, `admin.ornek.com`)
- [ ] `A` (ve varsa `AAAA`) kayıtları sunucu IP'sine işaret ediyor (`dig +short api.ornek.com`)
- [ ] TTL dağıtımdan önce düşürüldü (örn. 300 sn)
- [ ] `deploy/nginx.conf` içindeki `server_name` ve `ssl_certificate*` yolları gerçek alan adlarıyla değiştirildi

## 2. SSL (Let's Encrypt)

- [ ] `certbot certonly` ile tüm alan adları için sertifika alındı
- [ ] `certbot renew --dry-run` başarılı; yenileme sonrası nginx reload hook'u tanımlı
- [ ] `curl -sI http://api.ornek.com` → `301` ile `https://`'e yönleniyor
- [ ] `curl -sI https://api.ornek.com` → `Strict-Transport-Security` başlığı var (Laravel `SecurityHeaders` ekler)
- [ ] SSL Labs / `openssl s_client` ile TLS 1.2+ doğrulandı

## 3. `.env.production` doldurma

Şablon: `backend/.env.production.example` → sunucuda `backend/.env` (VPS) veya `backend/.env.production` (Docker). **Git'e girmez.**

- [ ] `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://...`
- [ ] `APP_KEY` üretildi (`php artisan key:generate --show`) ve **güvenli yerde yedeklendi** (kaybolursa şifreli veri çözülemez)
- [ ] `DB_HOST/DB_DATABASE/DB_USERNAME/DB_PASSWORD` (Docker: ayrıca `DB_ROOT_PASSWORD`); parolalar güçlü ve benzersiz
- [ ] `SESSION_DOMAIN`, `SESSION_SECURE_COOKIE=true`, `SESSION_ENCRYPT=true`
- [ ] `CORS_ALLOWED_ORIGINS` ve `SANCTUM_STATEFUL_DOMAINS` yalnızca gerçek panel/admin alan adlarını içeriyor (`*` **yok**)
- [ ] `MAIL_*` gerçek SMTP; test e-postası gönderildi (`php artisan tinker` → `Mail::raw(...)`)
- [ ] `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` (≥ 12 karakter, `admin@admin` değil)
- [ ] `SEED_HARMANSAH_DEMO=false`
- [ ] `LOG_LEVEL=warning`, `LOG_STACK=daily`
- [ ] `PAYMENT_WEBHOOK_SECRET` boş (ödeme entegrasyonu yapılana kadar)
- [ ] `REGISTRATION_FEE_DEFAULT_AMOUNT`, `STANDARD_PLAN_PRICE_MONTHLY` iş kararına göre ayarlandı
- [ ] Dosya izni: `chmod 640 .env`; repoda `git status` ile `.env*` izlenmiyor

## 4. İlk dağıtım

- [ ] `./deploy/deploy.sh --maintenance` (veya `--docker`) hatasız tamamlandı
- [ ] `php artisan db:seed --force` çalıştı (standart plan + süper admin)
- [ ] `.env`'den `SUPER_ADMIN_PASSWORD` silindi, `php artisan config:cache` yenilendi
- [ ] `php artisan about` → `Environment: production`, `Debug Mode: OFF`, `Config/Routes/Views: CACHED`
- [ ] `php artisan route:cache` hatasız (closure rota hatası verirse `routes/web.php` içindeki closure'ları controller'a taşıyın)
- [ ] `curl -fsS https://api.ornek.com/up` → 200

## 5. Süper admin oluşturma

- [ ] Seed ile oluşan süper admin ile `https://admin.ornek.com/admin` (veya `/admin`) üzerinden giriş yapıldı
- [ ] Alternatif/ek yönetici: `php artisan galeri:make-super-admin kullanici@ornek.com` (kullanıcı DB'de kayıtlı olmalı)
- [ ] Süper admin parolası parola yöneticisine kaydedildi; paylaşılan hesap kullanılmıyor

## 6. İlk tenant (galeri) açma

Süper admin panelinden **veya** API ile:

```bash
TOKEN=$(curl -s https://api.ornek.com/api/v1/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"SUPER_ADMIN_EMAIL","password":"..."}' | jq -r .token)

curl -s https://api.ornek.com/api/v1/admin/tenants \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"tenant_name":"Örnek Oto Galeri","name":"Galeri Sahibi","email":"sahip@ornek.com",
       "password":"GucluParola123!","password_confirmation":"GucluParola123!"}'
```

- [ ] Yanıt `201`; kullanıcı `owner` rolüyle, 14 gün deneme aboneliğiyle oluştu
- [ ] Galeri sahibi hesabıyla giriş yapıldı (`/api/v1/login` → `tenants` dizisi dolu)
- [ ] Sahip ile örnek akış denendi: araç ekle + fotoğraf yükle (≤ 8 MB), kasa hareketi, PDF/Excel rapor
- [ ] `staff` rolünde bir kullanıcı eklenip izin sınırları doğrulandı (örn. `treasury.*` 403 döner)
- [ ] Kayıt ücreti/abonelik alanları süper admin panelinden güncellenebiliyor
- [ ] Test tenant'ı silindi/askıya alındı (gerçek veriyle karışmasın)

## 7. Mobil uygulama (`EXPO_PUBLIC_API_URL`)

- [ ] EAS build'de `EXPO_PUBLIC_API_URL=https://api.ornek.com` (sonunda `/` ve `/api` **yok**; istemci `/api/v1/...` ekler)
  - `mobile/eas.json` → ilgili build profilinin `env` bölümüne veya `eas secret`/`eas env:create` ile
  - Alternatif: `mobile/app.json` → `expo.extra.apiBaseUrl`
- [ ] `mobile/app.json` Android `usesCleartextTraffic: true` — **production build'den önce `false` yapın** (yalnızca HTTPS)
- [ ] Gerçek cihazda giriş, araç listesi ve push token kaydı (`/api/v1/push-tokens`) doğrulandı
- [ ] Apple/Google hesapları, uygulama simgesi/logo ve mağaza bilgileri hazır (kullanıcı tarafında manuel)
- [ ] `npx tsc --noEmit` temiz

## 8. Zamanlanmış görevler ve kuyruk

- [ ] Her dağıtımda `php artisan galeri:sync-rbac` çalıştı (deploy.sh otomatik yapar)
- [ ] Queue worker çalışıyor: `supervisorctl status` (VPS) veya `docker compose ps queue`
- [ ] Zamanlayıcı çalışıyor: `/etc/cron.d/galeri` (VPS) veya `scheduler` konteyneri; `php artisan schedule:list`
- [ ] `php artisan queue:failed` boş
- [ ] Hatırlatma e-postası/Expo push gerçek bir kayıtla uçtan uca denendi (`php artisan galeri:dispatch-reminders`)

## 9. Yedek testi

- [ ] Günlük yedek çalışıyor: `php artisan galeri:backup-database` elle çalıştırıldı, `storage/app/backups` altında `-db.sql.gz` + `-files.tar.gz` var; `schedule:list` içinde görünüyor (ayrıntı: [`OPERATIONS.md`](OPERATIONS.md) §3)
- [ ] `BACKUP_NOTIFY_EMAIL` dolu ve SMTP çalışıyor (başarısız yedek e-postası)
- [ ] Yedekler sunucu **dışına** kopyalanıyor (S3/rsync/farklı sağlayıcı)
- [ ] **Geri yükleme provası yapıldı**: yedek, boş bir DB'ye yüklendi ve uygulama açıldı (süre/RTO not edildi)
- [ ] `APP_KEY` ve `.env` içeriği (parolasız şablon hariç) güvenli şekilde ayrıca saklandı
- [ ] Yedek saklama süresi tanımlı (varsayılan: 14 gün), `galeri:prune-audit-logs` (`AUDIT_LOG_RETENTION_DAYS`) uyumlu

## 10. İzleme

- [ ] Uptime monitörü (UptimeRobot / Better Stack / benzeri): `https://api.ornek.com/api/health` (200 + `"status":"ok"`) ve `https://api.ornek.com/up` her 1 dk, bildirim e-posta/SMS (bkz. [`OPERATIONS.md`](OPERATIONS.md) §4)
- [ ] SSL bitiş uyarısı (monitör üzerinden, 14 gün önce)
- [ ] Disk doluluğu ve MySQL yaşam sinyali için basit uyarı (`df -h`, `systemctl status mysql`)
- [ ] Log'lar gözden geçirildi: `storage/logs/laravel-*.log`, nginx `error.log`

### Sentry doğrulaması

- [ ] `SENTRY_LARAVEL_DSN` dolduruldu
- [ ] **Not:** `backend/composer.json` içinde şu an `sentry/sentry-laravel` paketi **yok**; yalnızca `.env` anahtarı hazır.
      Kullanmak için: `composer require sentry/sentry-laravel` → `php artisan sentry:publish --dsn=...` ve `bootstrap/app.php` `withExceptions` içine `Sentry\Laravel\Integration::handles($exceptions)` ekleyin.
- [ ] Test hatası gönderildi (`php artisan sentry:test`) ve Sentry panelinde göründü
- [ ] Mobil için ayrı DSN/`sentry-expo` kararı verildi (`docs/DECISIONS.md`'ye not düşün)

## 11. Güvenlik son kontrolü

- [ ] `APP_DEBUG=false`; hata sayfaları stack trace göstermiyor (var olmayan bir rotaya istek atın)
- [ ] `https://api.ornek.com/.env` ve `/.git/config` → 404
- [ ] Yalnızca 22/80/443 dış dünyaya açık (`ufw status`); MySQL 3306 kapalı
- [ ] SSH parolayla giriş kapalı; `fail2ban` aktif
- [ ] Login rate limit doğrulandı (9. yanlış denemede `429`)
- [ ] Varsayılan `admin@admin` / `Admin123` hesabı **yok** (`select email from users where is_super_admin=1`)
- [ ] Demo veri yok (`SEED_HARMANSAH_DEMO=false`, demo kullanıcı DB'de değil)
- [ ] Bilinen açık risk: CSP'de `'unsafe-inline'` (`docs/DECISIONS.md`) kabul edildi/ertelendi
- [ ] Uygulama bir yük dengeleyici/ters proxy **arkasındaysa**: `trustProxies` yapılandırıldı (nginx'i doğrudan internete açan kurulumda gerekmez)

## 12. Go-live

- [ ] `./deploy/deploy.sh` ikinci kez çalıştırıldı — idempotent, hata yok
- [ ] Geri alma planı okundu (`DEPLOY_VPS.md` → "Geri alma"); önceki commit/yedek not edildi
- [ ] DNS TTL normale döndürüldü
- [ ] `php artisan test` (CI veya yerelde) yeşil; dağıtılan commit etiketlendi (`git tag v1.0.0`)
- [ ] İlk müşteri galerisi açıldı, sahibine giriş bilgileri güvenli kanaldan iletildi
- [ ] Destek/iletişim kanalı ve olay müdahale kişisi belirlendi
- [ ] İlk 24 saat log ve uptime izlendi
