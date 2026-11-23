# Güvenlik incelemesi (Faz 1.5)

Tarama tarihi: 2026-11-23

## Düzeltilenler

| Bulgu | Risk | Düzeltme |
|-------|------|----------|
| `PaymentWebhookController` imzasız stub; abonelik aktive edebiliyordu | Kritik | Fail-closed 503 + HMAC `hash_equals` |
| Production seeder varsayılan `admin@admin` / `Admin123` | Yüksek | Production'da env zorunlu, zayıf şifre/default email reddi |
| `SEED_HARMANSAH_DEMO` varsayılan true | Orta | Varsayılan `false`; production hard-reject |
| `exists:contacts,id` vb. tenant filtresiz | Yüksek | `TenantScoped::exists()` |
| Rate limit yalnızca login/public-share | Orta | `api`, `api-write`, `uploads` limitleri |
| Güvenlik başlıkları yok | Orta | `SecurityHeaders` middleware |
| CORS yapılandırması eksik | Orta | `config/cors.php` + `CORS_ALLOWED_ORIGINS` |
| Production `APP_DEBUG=true` sessiz | Orta | Açılışta uyarı log |

## Zaten iyi olanlar

- Araç fotoğraf yükleme: MIME (`mimetypes` + `mimes`), boyut, adet limiti
- Tenant middleware + `BelongsToTenant` global scope
- Spatie permission + `FinancialVisibility` maskeleme
- Login throttle (8/dk)
- Public share throttle

## Açık / takip

| Madde | Öncelik | Not |
|-------|---------|-----|
| CSP `unsafe-inline` kaldırma | Orta | Panel JS event delegation refactor |
| Gerçek ödeme sağlayıcı imza şeması | Yüksek | `TODO(payment)` |
| Audit log PII scrub | Düşük | Şifre/token loglanmıyor; ek alan taraması Faz 6 |
| Storage symlink public path | Bilgi | `php artisan storage:link` deploy checklist'te |
| Mass-assignment | Bilgi | Modeller `$fillable` kullanıyor; kritik alanlar controller validate |

## Test

- `tests/Feature/PaymentWebhookTest.php` — secret yok / imza hatalı / geçerli HMAC
