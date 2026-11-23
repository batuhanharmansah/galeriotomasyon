# syntax=docker/dockerfile:1.7
# =============================================================================
# GaleriERP — production image (php-fpm 8.3)
#
# Stages
#   base   : php-fpm + gerekli eklentiler + php.ini ayarları
#   vendor : composer bağımlılıkları (--no-dev, cache dostu katman)
#   app    : uygulama kodu + optimize edilmiş autoloader  (php-fpm / queue / scheduler)
#   web    : nginx + public/ içeriği (statik dosyalar için)
#
# Build:  docker compose -f docker-compose.prod.yml build
# Not  :  .env ASLA imaja kopyalanmaz (bkz. .dockerignore); ortam değişkenleri
#         compose `env_file` ile çalışma anında verilir.
# =============================================================================

ARG PHP_VERSION=8.3
ARG NGINX_VERSION=1.27

# -----------------------------------------------------------------------------
# base
# -----------------------------------------------------------------------------
FROM php:${PHP_VERSION}-fpm-alpine AS base

# Çalışma zamanı kütüphaneleri (build sonunda kalır) + geçici derleme araçları
# mariadb-client: `galeri:backup-database` için mysqldump (MySQL 8.4 ile geri yükleme provası yapın).
RUN set -eux; \
    apk add --no-cache \
        freetype \
        icu-libs \
        libjpeg-turbo \
        libpng \
        libzip \
        libwebp \
        tzdata \
        mariadb-client \
    ; \
    apk add --no-cache --virtual .build-deps \
        $PHPIZE_DEPS \
        freetype-dev \
        icu-dev \
        libjpeg-turbo-dev \
        libpng-dev \
        libwebp-dev \
        libzip-dev \
    ; \
    docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp; \
    docker-php-ext-install -j"$(nproc)" \
        bcmath \
        exif \
        gd \
        intl \
        opcache \
        pcntl \
        pdo_mysql \
        zip \
    ; \
    apk del --no-network .build-deps; \
    rm -rf /tmp/* /var/cache/apk/*

# `mbstring` resmi php imajında derlenmiş olarak gelir; ayrıca kurulmaz.
# Build'i, istenen eklentilerden biri eksikse BAŞARISIZ yapan doğrulama:
RUN set -eux; \
    for ext in pdo_mysql mbstring exif pcntl bcmath gd zip intl opcache; do \
        php -r "exit(extension_loaded('${ext}') ? 0 : 1);" || { echo "Eksik PHP eklentisi: ${ext}" >&2; exit 1; }; \
    done

# PHP ayarları — upload limitleri nginx client_max_body_size (20M) ile uyumlu olmalı.
RUN { \
        echo 'expose_php=0'; \
        echo 'memory_limit=256M'; \
        echo 'upload_max_filesize=20M'; \
        echo 'post_max_size=25M'; \
        echo 'max_file_uploads=20'; \
        echo 'date.timezone=UTC'; \
        echo 'opcache.enable=1'; \
        echo 'opcache.enable_cli=1'; \
        echo 'opcache.memory_consumption=192'; \
        echo 'opcache.interned_strings_buffer=16'; \
        echo 'opcache.max_accelerated_files=20000'; \
        echo 'opcache.validate_timestamps=0'; \
    } > /usr/local/etc/php/conf.d/zz-galeri.ini

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# -----------------------------------------------------------------------------
# vendor
# -----------------------------------------------------------------------------
FROM base AS vendor

ENV COMPOSER_ALLOW_SUPERUSER=1 \
    COMPOSER_NO_INTERACTION=1

COPY composer.json composer.lock ./
RUN composer install \
        --no-dev \
        --no-scripts \
        --no-autoloader \
        --prefer-dist \
        --no-progress

# -----------------------------------------------------------------------------
# app  (php-fpm, queue worker ve scheduler aynı imajı kullanır)
# -----------------------------------------------------------------------------
FROM base AS app

ENV COMPOSER_ALLOW_SUPERUSER=1 \
    COMPOSER_NO_INTERACTION=1 \
    APP_ENV=production \
    APP_DEBUG=false

COPY --from=vendor /var/www/html/vendor ./vendor
COPY . .

RUN set -eux; \
    mkdir -p \
        storage/app/public \
        storage/app/private \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache; \
    # public/storage -> storage/app/public (artisan storage:link eşdeğeri; imaja gömülü)
    rm -rf public/storage; \
    ln -s /var/www/html/storage/app/public public/storage; \
    # autoloader + package:discover (APP_KEY gerekmez)
    composer dump-autoload --optimize --classmap-authoritative --no-dev; \
    chown -R www-data:www-data storage bootstrap/cache; \
    chmod -R ug+rwX storage bootstrap/cache; \
    chmod +x docker/entrypoint.sh

ENTRYPOINT ["/var/www/html/docker/entrypoint.sh"]
CMD ["php-fpm"]
EXPOSE 9000

# -----------------------------------------------------------------------------
# web  (nginx; yalnızca public/ ve storage symlink'i — PHP kodu içermez)
# nginx.conf imaja gömülmez; compose ile /etc/nginx/conf.d/default.conf olarak bağlanır.
# -----------------------------------------------------------------------------
FROM nginx:${NGINX_VERSION}-alpine AS web

COPY --from=app /var/www/html/public /var/www/html/public
RUN rm -rf /var/www/html/public/storage \
    && ln -s /var/www/html/storage/app/public /var/www/html/public/storage

EXPOSE 80 443
