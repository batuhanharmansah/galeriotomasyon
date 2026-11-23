# GaleriERP — Backend (Laravel 13)

Mimari özeti, yerel kurulum (MAMP dahil), test çalıştırma, ortam değişkenleri tablosu ve rol/izin matrisi
**kök dizindeki [`README.md`](../README.md)** dosyasındadır.

Sık kullanılan komutlar (`backend/` içinde):

```bash
composer setup     # ilk kurulum (.env, key, migrate, npm build)
composer serve     # http://localhost:8000
composer dev       # sunucu + kuyruk + log + vite
composer test      # php artisan test
php artisan galeri:sync-rbac   # izin/rol senkronu (yeni izin eklendikten sonra)
```

Dağıtım: [`../docs/DEPLOY_VPS.md`](../docs/DEPLOY_VPS.md), [`../docs/DEPLOY_CHECKLIST.md`](../docs/DEPLOY_CHECKLIST.md),
Docker için [`Dockerfile`](Dockerfile) ve [`../docker-compose.prod.yml`](../docker-compose.prod.yml).
