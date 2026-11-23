# Operasyon rehberi (yedek, izleme, zamanlanmış işler)

Bu doküman production'da çalışan GaleriERP backend'inin **günlük işletimi** içindir.
Kurulum için bkz. [`DEPLOY_VPS.md`](DEPLOY_VPS.md), go-live listesi için [`DEPLOY_CHECKLIST.md`](DEPLOY_CHECKLIST.md).

---

## 1. Her dağıtımda yapılacaklar

| Adım | Komut | Neden |
| --- | --- | --- |
| Migration | `php artisan migrate --force` | Şema güncellemesi |
| **RBAC senkronu** | **`php artisan galeri:sync-rbac`** | Yeni izinler **mevcut** kiracıların `owner`/`staff` rollerine ancak bu komutla yansır. Atlanırsa yeni modüller mevcut müşterilerde 403 verir. |
| Önbellek | `config:cache`, `route:cache`, `view:cache` | Performans |
| Kuyruk | `php artisan queue:restart` | Worker'lar yeni kodu yüklesin |

`deploy/deploy.sh` bu sırayı otomatik uygular (`migrate` → `galeri:sync-rbac` → cache → `queue:restart`).
Betik kullanmıyorsanız **`galeri:sync-rbac`'ı elle çalıştırmayı unutmayın**; komut idempotenttir, her dağıtımda çalıştırmak güvenlidir.

---

## 2. Zamanlanmış işler

Sunucuda tek cron satırı yeterlidir (Docker'da `scheduler` konteyneri `schedule:work` çalıştırır):

```cron
* * * * * www-data cd /var/www/galeri/backend && php artisan schedule:run >> /dev/null 2>&1
```

Tanımlar `backend/routes/console.php` içindedir (saatler **UTC**):

| Komut | Zaman | Amaç |
| --- | --- | --- |
| `galeri:dispatch-reminders` | saatlik | Araç/evrak vade hatırlatmaları (e-posta + Expo push) |
| `galeri:generate-recurring-transactions` | saatlik | Düzenli işlemleri (kira, maaş vb.) üretir; aynı dönem için çift kayıt oluşturmaz |
| `galeri:backup-database` | günlük 02:30 (`BACKUP_SCHEDULE_TIME`) | DB + `storage/app/public` yedeği, 14 gün rotasyon |
| `galeri:prune-audit-logs` | günlük 03:10 | `AUDIT_LOG_RETENTION_DAYS` (varsayılan 365, min. 30) gününden eski denetim kayıtlarını siler |
| `queue:prune-failed --hours=720` | günlük 03:20 | 30 günden eski `failed_jobs` kayıtlarını siler |

Hepsi `onOneServer()` (çoklu sunucuda tek çalışma; cache kilidi gerekir → `CACHE_STORE=database|redis`),
saatlik ve yedek işleri ayrıca `withoutOverlapping()` ile çakışmaz.

Doğrulama:

```bash
php artisan schedule:list
php artisan galeri:prune-audit-logs --dry-run
```

---

## 3. Yedekleme

### 3.1 Seçenek A (varsayılan): `galeri:backup-database`

Ek paket gerektirmeyen yerleşik komut:

```bash
php artisan galeri:backup-database              # DB + storage/app/public
php artisan galeri:backup-database --no-files   # yalnızca DB
```

Ne yapar:

1. **MySQL/MariaDB:** `mysqldump --single-transaction --quick --routines --triggers` (kilitleme yok, canlıyken güvenli).
   Parola komut satırına yazılmaz; 0600 izinli geçici `--defaults-extra-file` kullanılır ve hemen silinir.
   **SQLite (yerel/küçük kurulum):** `VACUUM INTO` ile tutarlı kopya (olmazsa dosya kopyası).
2. Dökümü gzip'ler ve **gzip bütünlüğünü sonuna kadar okuyarak doğrular**.
3. `storage/app/public` (araç fotoğrafları, belgeler) → `.tar.gz`. Dizin boşsa atlanır.
4. **Başarılı olursa** `BACKUP_RETENTION_DAYS` (14) günden eski `galeri-*` dosyalarını siler. Başarısız yedek eski yedekleri **silmez**.
5. Başarısızlıkta: yarım dosyalar temizlenir, çıkış kodu `1`, `storage/logs/laravel-*.log` içine `galeri.backup.failed`
   (+ Sentry kuruluysa otomatik raporlanır) ve `BACKUP_NOTIFY_EMAIL` doluysa e-posta gider.

Çıktı dizini: `BACKUP_PATH` (varsayılan `backend/storage/app/backups`, web'den erişilemez, `public` diskinin dışında).
Dosya adları (UTC): `galeri-YYYYMMDD-HHMMSS-db.sql.gz` ve `galeri-YYYYMMDD-HHMMSS-files.tar.gz`.

Gereksinimler:

* MySQL için `mysqldump` PATH'te olmalı (`apt install mysql-client`; Docker imajında `mariadb-client` kurulur).
  Farklı yol için `BACKUP_MYSQLDUMP_BINARY`. DB kullanıcısı `SELECT, SHOW VIEW, TRIGGER, LOCK TABLES, EVENT` yetkisine sahip olmalı.
* Çalıştıran kullanıcı (`www-data`) `BACKUP_PATH`'e yazabilmeli.

**Sunucu dışına kopya (zorunlu):** Yedekler aynı diskte durduğu sürece disk kaybında birlikte kaybolur. Örnek:

```cron
# 03:00 UTC — son yedekleri uzak depoya aktar (rclone/S3/rsync; kimlik bilgileri sunucuda)
0 3 * * * deploy rclone copy /var/www/galeri/backend/storage/app/backups remote:galeri-backups --max-age 2d
```

Docker: yedekler `app_storage` volume'ündeki `storage/app/backups` altındadır. Kopyalamak için:
`docker compose exec app ls storage/app/backups` ve `docker cp`/volume yedeği.

### 3.2 Seçenek B: `spatie/laravel-backup`

Kurulmadı (ek bağımlılık, kendi config/notification katmanı; bu ölçekte Seçenek A yeterli — bkz. `DECISIONS.md`).
İhtiyaç olursa (S3/SFTP hedefleri, Slack bildirimi, "yedek bayat" izleme, şifreleme):

```bash
composer require spatie/laravel-backup
php artisan vendor:publish --provider="Spatie\Backup\BackupServiceProvider"
```

`config/backup.php` içinde `source.files.include = [storage_path('app/public')]`, `source.databases = ['mysql']`,
`cleanup.default_strategy.keep_all_backups_for_days = 14` ayarlayın; `routes/console.php`'de
`galeri:backup-database` yerine `backup:run`, `backup:clean`, `backup:monitor` zamanlayın. İki yöntemi **aynı anda** çalıştırmayın.

### 3.3 Manuel yedek (dağıtım / riskli işlem öncesi)

```bash
cd /var/www/galeri/backend && sudo -u www-data php artisan galeri:backup-database
ls -lh storage/app/backups | tail
```

### 3.4 Geri yükleme

> Önce **boş bir test veritabanında** deneyin. Canlı geri yüklemede önce bakım modu: `php artisan down`.

**MySQL / MariaDB**

```bash
# 1) Yedeği seç
ls -1t storage/app/backups/galeri-*-db.sql.gz | head -3
# 2) (Canlıysa) bakım modu
php artisan down
# 3) Mevcut durumun güvenlik yedeği
php artisan galeri:backup-database --no-files
# 4) Geri yükle (hedef DB'yi boşaltıp yeniden oluşturmak istiyorsanız önce DROP/CREATE DATABASE)
gunzip -c storage/app/backups/galeri-YYYYMMDD-HHMMSS-db.sql.gz | mysql -u<kullanici> -p galeri_saas
# 5) Dosyalar (araç fotoğrafı/belge): arşiv storage/app/public'e göre göreli yollar içerir
tar -xzf storage/app/backups/galeri-YYYYMMDD-HHMMSS-files.tar.gz -C storage/app/public
chown -R www-data: storage/app/public
# 6) Şema/izin tutarlılığı ve önbellek
php artisan migrate --force          # yedek eski sürümse eksik migration'ları uygular
php artisan galeri:sync-rbac
php artisan cache:clear && php artisan queue:restart
php artisan up
# 7) Doğrula
curl -fsS https://api.ornek.com/api/health
```

**SQLite**

```bash
gunzip -c storage/app/backups/galeri-YYYYMMDD-HHMMSS-db.sqlite.gz > database/database.sqlite
```

**Geri yükleme provası (doğrulandı):** `tests/Feature/BackupDatabaseTest::test_command_creates_restorable_database_backup`
her test koşusunda gerçek bir SQLite dosyasını yedekler, gzip'i açar ve veriyi geri okur. MySQL için prova **sunucuda** yapılmalıdır
(`DEPLOY_CHECKLIST.md` §9): son yedeği boş bir veritabanına yükleyin, `php artisan tinker --execute="echo App\Models\Tenant::count();"`
ve `/api/health` ile doğrulayın, süreyi (RTO) not edin. **Sınanmamış yedek, yedek değildir.**

---

## 4. Sağlık ve uptime izleme

| Uç | Amaç | Kimlik | Yanıt |
| --- | --- | --- | --- |
| `GET /up` | Canlılık (Laravel varsayılanı; uygulama boot oluyor mu) | yok | `200` HTML |
| `GET /api/health` | Hazırlık: DB, cache, kuyruk, depolama | yok | `200` / `503` JSON |

`/api/health` örnek yanıtı:

```json
{
  "status": "ok",
  "checks": { "database": "ok", "cache": "ok", "queue": "ok", "storage": "ok" },
  "timestamp": "2026-11-23T13:30:00+00:00"
}
```

Bir kontrol başarısızsa HTTP **503**, `status: "degraded"` ve ilgili kontrol `"fail"` olur.

Kontroller:

* **database:** `select 1`
* **cache:** rastgele anahtar yaz → oku → sil
* **queue:** kuyruk bağlantısına erişim; `database` sürücüsünde en eski bekleyen iş `HEALTH_QUEUE_STALL_SECONDS`
  (300 sn) değerinden eskiyse **worker çalışmıyor** sayılır
* **storage:** `local` ve `public` disklerine yaz/oku/sil + `storage/logs` yazılabilirliği

Güvenlik: yanıt yalnızca `ok`/`fail` içerir — sürüm, ortam, host, yol, SQL veya istisna mesajı **yoktur**
(ayrıntı yalnızca sunucu logunda, `galeri.health.check_failed`). `Cache-Control: no-store`; IP başına dakikada 30 istek limiti.

### Uptime monitörü kurulumu (UptimeRobot / Better Stack / benzeri)

1. HTTP(S) monitörü: `https://api.ornek.com/api/health`, her **1 dk**, beklenen durum **200**.
   İsteğe bağlı anahtar kelime kontrolü: yanıtta `"status":"ok"`.
2. İkinci monitör: `https://api.ornek.com/up` (nginx/php-fpm ayakta mı — DB sorunlarından bağımsız).
3. 2 ardışık başarısızlıkta e-posta/SMS/Telegram; SSL bitişi için 14 gün önce uyarı.
4. Sunucu seviyesi: disk (`df -h`), MySQL (`systemctl status mysql`), Supervisor (`supervisorctl status`).

Sık görülen `503` nedenleri: `queue: fail` → worker durmuş (`supervisorctl restart galeri-worker:*`);
`storage: fail` → izinler (`chown -R www-data: storage`); `database: fail` → MySQL/kimlik bilgisi;
`cache: fail` → `cache` tablosu yok (`php artisan migrate`) veya Redis kapalı.

**Yedek izleme:** Başarısızlık e-postası (`BACKUP_NOTIFY_EMAIL`) yalnızca komut *çalışırsa* gelir. Cron/scheduler hiç çalışmazsa
sessiz kalır; bu yüzden (a) uzak depoda "son 26 saatte yeni dosya var mı" kontrolü veya (b) Healthchecks.io benzeri dead-man's-switch
(`galeri:backup-database` sonrası ping) önerilir.

---

## 5. Loglama

* Production: `LOG_CHANNEL=stack`, `LOG_STACK=daily`, `LOG_LEVEL=warning`, `LOG_DAILY_DAYS=14` (`.env.production.example`).
  Dosyalar `storage/logs/laravel-YYYY-MM-DD.log`; 14 günden eskisi otomatik silinir.
* Yapısal olay adları (grep için): `galeri.backup.completed`, `galeri.backup.failed`, `galeri.backup.notify_failed`, `galeri.health.check_failed`.
* **PII / sır:** Loglara parola, token, API anahtarı yazılmaz. Denetim günlüğü (`audit_logs.properties`) `AuditLogger` içinde
  `AuditPropertySanitizer`'dan geçer:
  * `password`, `token`, `secret`, `api_key`, `signature`… içeren anahtarlar → `[REDACTED]`
  * `email`, `phone`, `tc_no`, `tax_id`, `iban`, `address` → maskelenir (`a***@alan.com`, `*********67`)
  * **Sınır:** serbest metin alanlarındaki (örn. `notes`) kişisel veri tespit edilemez; denetim günlüğüne ham not yazan yeni kod eklemeyin.
  * `audit_logs.ip_address` güvenlik izi için tutulur; saklama süresi `AUDIT_LOG_RETENTION_DAYS` ile sınırlıdır (KVKK aydınlatma metninde belirtin).
* İstek gövdesi/başlıkları hiçbir yerde loglanmaz; hata sayfalarında stack trace gösterilmez (`APP_DEBUG=false`).
* Sentry: `SENTRY_LARAVEL_DSN` doluysa istisnalar raporlanır. `send_default_pii` **kapalı** kalmalıdır (bkz. `DEPLOY_CHECKLIST.md` §10).

---

## 6. Sorun giderme (kısa)

| Belirti | Kontrol |
| --- | --- |
| Yedek oluşmuyor | `schedule:list`, cron satırı, `grep galeri.backup storage/logs/laravel-*.log`, `BACKUP_ENABLED` |
| `mysqldump başarısız` | `which mysqldump`, DB yetkileri, `BACKUP_MYSQLDUMP_BINARY` |
| Yedek dizini dolu | `BACKUP_RETENTION_DAYS` düşür, uzak depoya taşı, `du -sh storage/app/backups` |
| Yeni izinler müşteride yok (403) | `php artisan galeri:sync-rbac` |
| `/api/health` 503 (`queue`) | Worker durmuş: `supervisorctl status`, `php artisan queue:failed` |
