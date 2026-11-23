# VPS dağıtım rehberi (Ubuntu 24.04 + nginx + php-fpm 8.3 + MySQL)

Klasik, Docker'sız kurulum. Docker tercih ediyorsanız bkz. [Docker ile dağıtım](#docker-ile-dağıtım-alternatif).
Dağıtım sonrası doğrulama için [`DEPLOY_CHECKLIST.md`](DEPLOY_CHECKLIST.md) dosyasını izleyin.

> Bu rehberde `ornek.com` yer tutucudur; kendi alan adınızla değiştirin.
> Ödeme entegrasyonu bu rehberin kapsamı dışındadır (`PAYMENT_WEBHOOK_SECRET` boş → webhook ucu kapalı/503).

## Mimari (sunucu)

```
İnternet ─► nginx :443 (TLS, gzip, statik cache, 20M upload)
              └─► php-fpm 8.3 (unix socket) ─► Laravel (backend/)
                                              ├─► MySQL 8 (127.0.0.1)
                                              ├─► queue:work   (supervisor, QUEUE_CONNECTION=database)
                                              └─► schedule:run (cron, her dakika)
```

Dizin düzeni (örnek): `/var/www/galeri` repo kökü, `/var/www/galeri/backend` Laravel kökü,
nginx `root` = `/var/www/galeri/backend/public`.

## 1. Sunucu hazırlığı

```bash
sudo apt update && sudo apt -y upgrade
sudo timedatectl set-timezone UTC          # tarihler UTC saklanır; arayüz yerelleştirir
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG www-data deploy
sudo usermod -aG sudo deploy               # veya §9'daki sınırlı sudoers

# Güvenlik duvarı
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'                # 80 + 443
sudo ufw enable
```

SSH'ı yalnızca anahtarla açık tutun (`PasswordAuthentication no`), `fail2ban` kurmanız önerilir.

## 2. Paketler

```bash
sudo apt -y install software-properties-common
sudo add-apt-repository -y ppa:ondrej/php     # Ubuntu 24.04'te PHP 8.3 varsayılan; 22.04 için gerekli
sudo apt update

sudo apt -y install nginx mysql-server supervisor git unzip curl cron \
  php8.3-fpm php8.3-cli php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl \
  php8.3-gd php8.3-zip php8.3-bcmath php8.3-intl php8.3-opcache

# Composer
curl -sS https://getcomposer.org/installer | php
sudo mv composer.phar /usr/local/bin/composer

# Certbot (güncel sürüm için snap)
sudo snap install --classic certbot
sudo ln -sf /snap/bin/certbot /usr/bin/certbot
```

`exif` ve `pcntl` PHP çekirdeğiyle (`php8.3-common`) gelir; doğrulayın:

```bash
php -m | grep -Ei '^(pdo_mysql|mbstring|exif|pcntl|bcmath|gd|zip|intl)$'   # 8 satır
```

### PHP ayarları

`/etc/php/8.3/fpm/conf.d/99-galeri.ini`:

```ini
expose_php=0
memory_limit=256M
upload_max_filesize=20M
post_max_size=25M
opcache.enable=1
opcache.validate_timestamps=0   ; deploy.sh php-fpm'i reload eder
opcache.memory_consumption=192
opcache.max_accelerated_files=20000
```

```bash
sudo systemctl restart php8.3-fpm
```

## 3. MySQL

```bash
sudo mysql_secure_installation
sudo mysql <<'SQL'
CREATE DATABASE galeri_saas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'galeri'@'127.0.0.1' IDENTIFIED BY 'GUCLU_BIR_PAROLA';
GRANT ALL PRIVILEGES ON galeri_saas.* TO 'galeri'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL
```

MySQL yalnızca `127.0.0.1`'de dinlemelidir (`bind-address = 127.0.0.1`); 3306'yı dışarı açmayın.

## 4. Kodu yerleştirme

```bash
sudo mkdir -p /var/www/galeri && sudo chown deploy:www-data /var/www/galeri
sudo -u deploy git clone <REPO_URL> /var/www/galeri
cd /var/www/galeri/backend
```

`public/build/` (Vite çıktısı) repoda commit'lidir; sunucuda Node/npm gerekmez.

## 5. Ortam dosyası (`.env`)

```bash
cd /var/www/galeri/backend
cp .env.production.example .env
nano .env
```

Doldurulacaklar (tam tablo: kök `README.md` → "Ortam değişkenleri"):

| Alan | Not |
|------|-----|
| `APP_URL` | `https://api.ornek.com` |
| `APP_KEY` | `php artisan key:generate --force` ile üretin (**bir kez**; sonra değiştirmeyin — şifreli oturum/veri bozulur) |
| `APP_DEBUG` | `false` |
| `DB_*` | §3'te oluşturduğunuz kullanıcı |
| `CORS_ALLOWED_ORIGINS`, `SANCTUM_STATEFUL_DOMAINS`, `SESSION_DOMAIN` | panel/admin alan adları |
| `MAIL_*` | gerçek SMTP |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | ilk seed için; parola ≥ 12 karakter, `admin@admin` reddedilir |
| `SENTRY_LARAVEL_DSN` | opsiyonel; bkz. checklist |
| `SEED_HARMANSAH_DEMO` | **`false`** kalmalı |

```bash
php artisan key:generate --force
chmod 640 .env && sudo chown deploy:www-data .env
```

`.env` asla git'e girmez (`backend/.gitignore`).

## 6. Dizin izinleri

```bash
cd /var/www/galeri/backend
sudo chown -R deploy:www-data storage bootstrap/cache
sudo find storage bootstrap/cache -type d -exec chmod 2775 {} \;   # setgid: yeni dosyalar www-data grubunda
sudo find storage bootstrap/cache -type f -exec chmod 664 {} \;
```

`deploy.sh` `umask 002` ile çalışır; `deploy` kullanıcısının oluşturduğu dosyalar grup tarafından yazılabilir kalır.

## 7. İlk dağıtım

```bash
cd /var/www/galeri
./deploy/deploy.sh --maintenance      # composer, migrate, sync-rbac, cache'ler, storage:link, queue:restart

cd backend
php artisan db:seed --force           # standart plan + süper admin (SUPER_ADMIN_* .env'den)
```

`db:seed` idempotenttir (`firstOrCreate` / `updateOrCreate`). Süper admin oluştuktan sonra
`.env` içindeki `SUPER_ADMIN_PASSWORD` değerini silin ve `php artisan config:cache` çalıştırın.

> `deploy.sh` `supervisorctl`/`systemctl reload` için `sudo -n` kullanır; yetkiyi §9'daki sudoers ile verin
> (yoksa betik uyarı verip devam eder, ilgili komutları elle çalıştırın).

## 8. nginx

```bash
cd /var/www/galeri
sudo cp deploy/nginx.conf /etc/nginx/sites-available/galeri
sudo nano /etc/nginx/sites-available/galeri
```

Dosyada yapılacak değişiklikler (başlıktaki yorumda da yazar):

1. `api.ornek.com panel.ornek.com admin.ornek.com` → kendi alan adlarınız (`server_name`, **iki yerde**) ve `ssl_certificate*` yolundaki dizin adı.
2. `upstream php_fpm { server app:9000; }` → `server unix:/run/php/php8.3-fpm.sock;`
3. `root /var/www/html/public;` → `root /var/www/galeri/backend/public;`
4. `access_log` / `error_log` yolları varsayılan `/var/log/nginx/` altında kalabilir.

Tek komutla:

```bash
sudo sed -i \
  -e 's#server app:9000;#server unix:/run/php/php8.3-fpm.sock;#' \
  -e 's#/var/www/html/public#/var/www/galeri/backend/public#' \
  -e 's#api.ornek.com#api.SIZIN-ALAN.com#g; s#panel.ornek.com#panel.SIZIN-ALAN.com#g; s#admin.ornek.com#admin.SIZIN-ALAN.com#g' \
  /etc/nginx/sites-available/galeri
```

**Henüz etkinleştirmeyin** — `:443` bloğu sertifika olmadan nginx'i başlatmaz. Önce aşağıdaki Let's Encrypt adımıyla sertifikayı alın.

### Let's Encrypt (TLS)

DNS `A/AAAA` kayıtları sunucuya işaret etmeli. nginx'in varsayılan sitesi ve `galeri` sitesi henüz **çalışmıyorken**:

```bash
sudo systemctl stop nginx
sudo mkdir -p /var/www/certbot
sudo certbot certonly --standalone \
  -d api.SIZIN-ALAN.com -d panel.SIZIN-ALAN.com -d admin.SIZIN-ALAN.com \
  --agree-tos -m ops@SIZIN-ALAN.com

# Yenilemelerin nginx çalışırken yapılabilmesi için webroot'a geçir
sudo certbot reconfigure --cert-name api.SIZIN-ALAN.com \
  --authenticator webroot --webroot-path /var/www/certbot \
  --deploy-hook "systemctl reload nginx"

sudo ln -s /etc/nginx/sites-available/galeri /etc/nginx/sites-enabled/galeri
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl enable --now nginx
sudo certbot renew --dry-run
```

Snap certbot yenilemeyi kendi timer'ı ile yapar (`systemctl list-timers | grep certbot`).
`certbot reconfigure` yoksa (eski sürüm) `snap` kurulumunu kullandığınızdan emin olun.

> Sertifika yolu `/etc/letsencrypt/live/<ilk -d alan adı>/` olur; `nginx.conf` içindeki yol ile aynı olmalı.

## 9. Supervisor (kuyruk worker'ı)

```bash
sudo cp /var/www/galeri/deploy/supervisor.conf /etc/supervisor/conf.d/galeri-worker.conf
# Farklı bir dizin kullanıyorsanız:  sudo sed -i 's#/var/www/galeri#/sizin/yol#g' /etc/supervisor/conf.d/galeri-worker.conf
sudo supervisorctl reread && sudo supervisorctl update
sudo supervisorctl status          # galeri-worker:galeri-worker_00 / _01  RUNNING
```

`deploy` kullanıcısının parolasız yeniden başlatma yapabilmesi için `/etc/sudoers.d/galeri-deploy` (`sudo visudo -f ...`):

```
deploy ALL=(root) NOPASSWD: /usr/bin/supervisorctl restart galeri-worker\:*, /usr/bin/systemctl reload php8.3-fpm
```

## 10. Zamanlanmış görevler (cron)

`/etc/cron.d/galeri`:

```cron
* * * * * www-data cd /var/www/galeri/backend && /usr/bin/php artisan schedule:run >> /dev/null 2>&1
```

Zamanlanan işler (`routes/console.php`): `galeri:dispatch-reminders` (saatlik), `galeri:generate-recurring-transactions` (saatlik),
`galeri:backup-database` (günlük 02:30 UTC), `galeri:prune-audit-logs` (günlük 03:10), `queue:prune-failed` (günlük 03:20). Çalıştığını doğrulayın: `sudo -u www-data php artisan schedule:list`.

## 11. Yedekleme

Yedek, zamanlayıcıdaki **`galeri:backup-database`** komutuyla (günlük 02:30 UTC) alınır: `mysqldump` + `storage/app/public` arşivi,
14 gün rotasyon, başarısızlıkta log/e-posta. Ek cron satırı gerekmez (§10'daki `schedule:run` yeterli).
Ön koşul: `sudo apt -y install mysql-client` (mysqldump) ve `.env` içinde `BACKUP_NOTIFY_EMAIL`.

```bash
sudo -u www-data php artisan galeri:backup-database      # elle deneme
ls -lh /var/www/galeri/backend/storage/app/backups
```

Yedekleri **sunucu dışına** kopyalayın (rclone/S3/rsync) — bkz. [`OPERATIONS.md`](OPERATIONS.md) §3. Geri yükleme adımları aynı dokümanın §3.4'ündedir.

**Geri yükleme testi yapılmamış yedek, yedek değildir** — checklist'teki "yedek testi" adımını uygulayın.

## 12. Doğrulama

```bash
curl -fsS https://api.SIZIN-ALAN.com/up                       # 200
curl -sI http://api.SIZIN-ALAN.com | head -1                  # 301 → https
curl -sI https://api.SIZIN-ALAN.com | grep -i strict-transport # HSTS (Laravel)
sudo supervisorctl status
sudo -u www-data php /var/www/galeri/backend/artisan about --only=environment
```

`about` çıktısında `Environment: production`, `Debug Mode: OFF`, `Config: CACHED`, `Routes: CACHED` görülmeli.

## Güncelleme (rutin dağıtım)

```bash
cd /var/www/galeri
HEALTHCHECK_URL=https://api.SIZIN-ALAN.com/up ./deploy/deploy.sh --pull --maintenance
```

`--maintenance` kısa bir kesinti pahasına migration sırasında tutarlılık sağlar. Geriye uyumlu migration'larda
bayrağı kullanmayarak (kesintisiz) dağıtabilirsiniz: yeni sütunları önce ekleyin, eskileri sonraki sürümde kaldırın.

## Geri alma (rollback)

1. `deploy.sh` sonunda yazdırılan **önceki commit**'i not edin (`git rev-parse --short HEAD`, dağıtımdan önce).
2. Uygulama kodunu geri alın:
   ```bash
   cd /var/www/galeri && git checkout <ONCEKI_COMMIT>
   ./deploy/deploy.sh
   ```
3. Migration geri alma yalnızca **o sürümde eklenen migration'lar geri alınabilirse**:
   ```bash
   cd backend && php artisan migrate:rollback --step=<N> --force
   ```
   Veri kaybı riski olan (sütun silen) migration'larda **önce dağıtım öncesi DB yedeğini** geri yükleyin:
   ```bash
   gunzip -c /var/backups/galeri/db-YYYY-MM-DD.sql.gz | mysql galeri_saas
   ```
4. `php artisan up` ile bakım modundan çıkın; `curl https://.../up` ile doğrulayın.

Büyük/riskli dağıtımlardan önce: `mysqldump` ile anlık yedek alın.

## Sorun giderme

| Belirti | Kontrol |
|---------|---------|
| 502 Bad Gateway | `systemctl status php8.3-fpm`; socket yolu `nginx.conf` ile aynı mı |
| 413 Request Entity Too Large | `client_max_body_size` (nginx) ve `post_max_size` / `upload_max_filesize` (PHP) |
| 500 + boş sayfa | `storage/logs/laravel-*.log`; `storage` izinleri; `APP_KEY` dolu mu |
| İş kuyruğu işlenmiyor | `supervisorctl status`; `storage/logs/worker.log`; `php artisan queue:failed` |
| Hatırlatma/otomatik işlem çalışmıyor | `/etc/cron.d/galeri` ve `schedule:list` |
| Eski kod çalışıyor | `sudo systemctl reload php8.3-fpm` (opcache), `php artisan optimize:clear && ...cache` |
| Fotoğraflar açılmıyor | `public/storage` symlink'i (`php artisan storage:link`) |

## Docker ile dağıtım (alternatif)

Aynı yığın (`app` php-fpm, `nginx`, `mysql`, `queue`, `scheduler`) repo kökündeki `docker-compose.prod.yml` ile:

```bash
cp backend/.env.production.example backend/.env.production    # doldurun (DB_ROOT_PASSWORD dahil)
sudo mkdir -p /var/www/certbot
sudo certbot certonly --standalone -d api.SIZIN-ALAN.com ...  # §8, compose'dan ÖNCE
# deploy/nginx.conf içindeki alan adlarını düzenleyin (upstream/root'u DEĞİŞTİRMEYİN)

./deploy/deploy.sh --docker                                    # build + up -d + migrate + sync-rbac + queue:restart
docker compose --env-file backend/.env.production -f docker-compose.prod.yml exec app php artisan db:seed --force
```

- Cron/Supervisor gerekmez: `scheduler` (`schedule:work`) ve `queue` konteynerleri bunların yerini alır.
- Yenilemede nginx'i yeniden yükleyin: `--deploy-hook "docker compose -f /var/www/galeri/docker-compose.prod.yml exec -T nginx nginx -s reload"`.
- MySQL verisi `mysql_data`, yüklemeler `app_storage` named volume'lerindedir — **yedekleyin**.
- Konteyner log'ları: `docker compose ... logs -f app queue scheduler nginx`.
