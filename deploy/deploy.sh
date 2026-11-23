#!/usr/bin/env bash
# =============================================================================
# GaleriERP — dağıtım betiği (idempotent; tekrar çalıştırmak güvenlidir)
#
# Adımlar
#   composer install --no-dev -o  ->  migrate --force  ->  galeri:sync-rbac
#   ->  config/route/view cache  ->  storage:link  ->  queue:restart
#
# Kullanım
#   ./deploy/deploy.sh                  # klasik VPS (host üzerinde php/composer)
#   ./deploy/deploy.sh --pull           # önce `git pull --ff-only`
#   ./deploy/deploy.sh --maintenance    # bakım modunda (down/up) dağıt
#   ./deploy/deploy.sh --docker         # docker compose (build + up + migrate)
#   ./deploy/deploy.sh --help
#
# Ortam değişkenleri (opsiyonel)
#   APP_DIR            Laravel kökü                (varsayılan: <repo>/backend)
#   PHP_BIN            php yürütücüsü              (varsayılan: php)
#   COMPOSER_BIN       composer yürütücüsü         (varsayılan: composer)
#   PHP_FPM_SERVICE    systemd php-fpm servisi     (varsayılan: php8.3-fpm; boş = atla)
#   SUPERVISOR_PROGRAM supervisor program adı      (varsayılan: galeri-worker; boş = atla)
#   HEALTHCHECK_URL    dağıtım sonrası GET kontrolü (örn. https://api.ornek.com/up)
#   COMPOSE_FILE_PATH  compose dosyası             (varsayılan: <repo>/docker-compose.prod.yml)
#   COMPOSE_ENV_FILE   compose --env-file          (varsayılan: <repo>/backend/.env.production)
#
# Geri alma: dağıtımdan önceki commit sonda yazdırılır; bkz. docs/DEPLOY_VPS.md §Geri alma.
# =============================================================================
set -Eeuo pipefail
# Oluşan dosyalar (log, cache) www-data grubu tarafından da yazılabilsin.
umask 002

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="${APP_DIR:-${REPO_ROOT}/backend}"
PHP_BIN="${PHP_BIN:-php}"
COMPOSER_BIN="${COMPOSER_BIN:-composer}"
PHP_FPM_SERVICE="${PHP_FPM_SERVICE-php8.3-fpm}"
SUPERVISOR_PROGRAM="${SUPERVISOR_PROGRAM-galeri-worker}"
HEALTHCHECK_URL="${HEALTHCHECK_URL:-}"
COMPOSE_FILE_PATH="${COMPOSE_FILE_PATH:-${REPO_ROOT}/docker-compose.prod.yml}"
COMPOSE_ENV_FILE="${COMPOSE_ENV_FILE:-${APP_DIR}/.env.production}"

USE_DOCKER=0
DO_PULL=0
MAINTENANCE=0
IN_MAINTENANCE=0

log()  { printf '\033[1;34m[deploy]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[deploy] UYARI:\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31m[deploy] HATA:\033[0m %s\n' "$*" >&2; exit 1; }

usage() { sed -n '3,26p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

for arg in "$@"; do
    case "$arg" in
        --docker)      USE_DOCKER=1 ;;
        --pull)        DO_PULL=1 ;;
        --maintenance) MAINTENANCE=1 ;;
        -h|--help)     usage; exit 0 ;;
        *)             die "Bilinmeyen argüman: $arg (bkz. --help)" ;;
    esac
done

# --- artisan / compose yardımcıları -------------------------------------------
compose() {
    docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE_PATH" "$@"
}

artisan() {
    if [[ "$USE_DOCKER" -eq 1 ]]; then
        compose exec -T app php artisan "$@"
    else
        (cd "$APP_DIR" && "$PHP_BIN" artisan "$@")
    fi
}

on_error() {
    local code=$?
    warn "Dağıtım ${BASH_LINENO[0]}. satırda başarısız oldu (çıkış kodu ${code})."
    if [[ "$IN_MAINTENANCE" -eq 1 ]]; then
        warn "Uygulama BAKIM MODUNDA bırakıldı (migration yarım kalmış olabilir)."
        warn "Sorunu giderip '${PHP_BIN} artisan up' ile açın veya geri alın (docs/DEPLOY_VPS.md)."
    fi
    exit "$code"
}
trap on_error ERR

# --- ön kontroller -----------------------------------------------------------
[[ -d "$APP_DIR" ]] || die "APP_DIR bulunamadı: $APP_DIR"

if [[ "$USE_DOCKER" -eq 1 ]]; then
    command -v docker >/dev/null || die "docker bulunamadı."
    [[ -f "$COMPOSE_FILE_PATH" ]] || die "Compose dosyası yok: $COMPOSE_FILE_PATH"
    [[ -f "$COMPOSE_ENV_FILE" ]]  || die "Env dosyası yok: $COMPOSE_ENV_FILE (cp backend/.env.production.example backend/.env.production)"
    ENV_FILE="$COMPOSE_ENV_FILE"
else
    command -v "$PHP_BIN" >/dev/null      || die "php bulunamadı ($PHP_BIN)."
    command -v "$COMPOSER_BIN" >/dev/null || die "composer bulunamadı ($COMPOSER_BIN)."
    ENV_FILE="${APP_DIR}/.env"
    [[ -f "$ENV_FILE" ]] || die ".env yok: $ENV_FILE (cp .env.production.example .env ve doldurun)."
fi

grep -Eq '^APP_ENV=production\s*$' "$ENV_FILE" || warn "APP_ENV=production değil ($ENV_FILE)."
grep -Eq '^APP_DEBUG=false\s*$'    "$ENV_FILE" || warn "APP_DEBUG=false değil — production'da zorunlu."
grep -Eq '^APP_KEY=.+'             "$ENV_FILE" || die  "APP_KEY boş. Üretin: ${PHP_BIN} artisan key:generate --show"

PREVIOUS_REV="(git yok)"
if git -C "$REPO_ROOT" rev-parse --git-dir >/dev/null 2>&1; then
    PREVIOUS_REV="$(git -C "$REPO_ROOT" rev-parse --short HEAD)"
    if [[ "$DO_PULL" -eq 1 ]]; then
        log "git pull --ff-only"
        git -C "$REPO_ROOT" pull --ff-only
    fi
fi
NEW_REV="$(git -C "$REPO_ROOT" rev-parse --short HEAD 2>/dev/null || echo '?')"
log "Sürüm: ${PREVIOUS_REV} -> ${NEW_REV}  (docker=${USE_DOCKER})"

# --- 1) imaj / bağımlılıklar --------------------------------------------------
if [[ "$USE_DOCKER" -eq 1 ]]; then
    log "docker compose build + up -d"
    compose up -d --build --remove-orphans
    log "app konteyneri hazır olana kadar bekleniyor..."
    for _ in $(seq 1 30); do
        if compose exec -T app php -r 'exit(0);' >/dev/null 2>&1; then break; fi
        sleep 2
    done
else
    log "composer install --no-dev -o"
    (cd "$APP_DIR" && "$COMPOSER_BIN" install --no-dev --optimize-autoloader --no-interaction --prefer-dist)
fi

# --- 2) bakım modu (opsiyonel) ------------------------------------------------
if [[ "$MAINTENANCE" -eq 1 ]]; then
    log "Bakım modu açılıyor"
    artisan down --retry=60 --refresh=15
    IN_MAINTENANCE=1
fi

# --- 3) veritabanı + RBAC -----------------------------------------------------
log "php artisan migrate --force"
artisan migrate --force

log "php artisan galeri:sync-rbac"
artisan galeri:sync-rbac

# --- 4) önbellekler (docker'da entrypoint konteyner başlangıcında üretir) ------
if [[ "$USE_DOCKER" -eq 0 ]]; then
    log "config / route / view cache"
    artisan config:cache
    artisan route:cache
    artisan view:cache

    if [[ ! -L "${APP_DIR}/public/storage" ]]; then
        log "php artisan storage:link"
        artisan storage:link
    else
        log "storage:link zaten mevcut"
    fi
fi

# --- 5) kuyruk + php-fpm yeniden yükleme ---------------------------------------
log "php artisan queue:restart"
artisan queue:restart

if [[ "$USE_DOCKER" -eq 0 ]]; then
    if [[ -n "$SUPERVISOR_PROGRAM" ]] && command -v supervisorctl >/dev/null; then
        log "supervisorctl restart ${SUPERVISOR_PROGRAM}:*"
        sudo -n supervisorctl restart "${SUPERVISOR_PROGRAM}:*" || warn "Supervisor yeniden başlatılamadı (sudo yetkisi?)."
    fi
    if [[ -n "$PHP_FPM_SERVICE" ]] && command -v systemctl >/dev/null; then
        # opcache.validate_timestamps=0 ise yeni kodun görünmesi için reload gerekir.
        log "systemctl reload ${PHP_FPM_SERVICE}"
        sudo -n systemctl reload "$PHP_FPM_SERVICE" || warn "php-fpm reload edilemedi (sudo yetkisi?)."
    fi
fi

# --- 6) bakım modundan çık -----------------------------------------------------
if [[ "$IN_MAINTENANCE" -eq 1 ]]; then
    log "Bakım modu kapatılıyor"
    artisan up
    IN_MAINTENANCE=0
fi

# --- 7) sağlık kontrolü --------------------------------------------------------
if [[ -n "$HEALTHCHECK_URL" ]]; then
    log "Sağlık kontrolü: ${HEALTHCHECK_URL}"
    curl -fsS --max-time 15 --retry 3 --retry-delay 2 "$HEALTHCHECK_URL" >/dev/null \
        || die "Sağlık kontrolü başarısız: ${HEALTHCHECK_URL}"
fi

log "Tamam. Önceki sürüm: ${PREVIOUS_REV} (geri alma için: git checkout ${PREVIOUS_REV} && ./deploy/deploy.sh)"
