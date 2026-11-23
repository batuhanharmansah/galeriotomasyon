#!/bin/sh
# GaleriERP container entrypoint.
#
# Çalışma anındaki GERÇEK ortam değişkenleriyle (compose env_file) Laravel
# önbelleklerini üretir; ardından asıl komutu çalıştırır.
# Atlamak için: GALERI_SKIP_OPTIMIZE=1
set -eu

cd /var/www/html

if [ "${GALERI_SKIP_OPTIMIZE:-0}" != "1" ]; then
    # Önbellek üretimi başarısız olsa bile konteyner ayağa kalkmalı (yavaş ama çalışır);
    # hata loga yazılır.
    for cmd in config:cache route:cache view:cache; do
        php artisan "$cmd" --no-interaction >/dev/null 2>&1 \
            || echo "[entrypoint] UYARI: php artisan ${cmd} başarısız (önbellek olmadan devam)." >&2
    done
fi

exec "$@"
