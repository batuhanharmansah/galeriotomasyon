# Otomatik testler (backend)

PHPUnit, SQLite `:memory:` üzerinde çalışır (`backend/phpunit.xml`); gerçek DB, ödeme sağlayıcısı veya sır gerekmez.

```bash
cd backend
composer install
cp .env.example .env && php artisan key:generate   # yalnızca ilk kurulumda
php artisan test                                   # tüm testler
php artisan test --filter TenantIsolationTest      # tek sınıf
vendor/bin/pint --test tests database/factories    # stil denetimi (CI'da zorunlu)
```

## Yapı

| Yol | İçerik |
| --- | --- |
| `tests/Support/ApiTestCase.php` | Ortak taban: `createTenant()`, `createMember()`, `actingAsMember()`. Her istekten önce `current_tenant` ve Spatie team bağlamı sıfırlanır (production'daki "her istek temiz süreç" davranışı). |
| `database/factories/*` | Kiracıya ait modeller `TenantOwnedFactory` (`->forTenant($tenant)`) üzerinden üretilir. Modellerde `HasFactory` yok; `VehicleFactory::new()->forTenant($t)->create()` biçimini kullanın. |
| `tests/Feature/TenantIsolationTest` | A kiracısı, B kiracısının kayıtlarını göremez/değiştiremez/silemez (13 kaynak + FK enjeksiyonu). |
| `tests/Feature/RbacFinancialMaskingTest` | Modül izinleri, `financials.view` yokken tutar maskeleme ve yazma reddi. |
| `tests/Feature/ExpenseTreasurySyncTest`, `VehicleSaleFlowTest`, `LoanInstallmentPaymentTest`, `TreasuryFlowTest`, `ContactRiskLimitTest` | Para akışları. |
| `tests/Feature/RecurringTransactionRunnerTest` | `RecurringTransactionRunner::runDue` (günlük/haftalık/aylık/yıllık/`once`, `end_date`, çift üretim yok). |
| `tests/Feature/DocumentUploadTest` | Araç ve çek/senet belge yükleme (MIME, boyut, adet, silme, izolasyon). |
| `tests/Feature/AuthAccessTest` | Login rate limit, askıya alınmış kiracı, abonelik durumu, süper-admin uçları. |
| `tests/Feature/PaymentWebhookTest` | Webhook fail-closed / HMAC. |

## CI

`.github/workflows/ci.yml`: PHP 8.3 + Composer cache → `php artisan test`, `pint --test` (testler + fabrikalar zorunlu; tüm proje bilgilendirme amaçlı), mobil için `npm ci && npx tsc --noEmit`.

## Bilinen açıklar (testlerde işaretli)

- `ContactRiskLimitTest::test_payment_that_reduces_debt_is_not_blocked_when_contact_is_over_limit` — *incomplete*: `block` modunda limit aşılmışken borcu azaltan tahsilat da 422 alıyor.
- `instruments`, `loans`, `budgets` için `financials.view` olmayan kullanıcı tutarı hiç gönderemediğinden kayıt oluşturamıyor ve `amount` NOT NULL olduğu için 500 alıyor (422 olmalı).
- `RecurringTransactionRunner::runDue` `end_date` tanımlıyken `next_run_at` saatini 00:00'a çekiyor (`startOfDay()` mutasyonu).
- Hiçbir uç belge yüklemede virüs taraması yapmıyor (MIME + boyut + adet denetimi var).
