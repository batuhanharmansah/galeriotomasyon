# Mimari / ürün kararları

| Tarih | Konu | Karar | Gerekçe |
|-------|------|--------|---------|
| 2026-11-23 | Ödeme webhook | `PAYMENT_WEBHOOK_SECRET` yoksa 503 fail-closed | Yanlışlıkla abonelik aktive edilmesini engellemek |
| 2026-11-23 | Demo seeder | `SEED_HARMANSAH_DEMO` varsayılan `false`; production'da hard-reject | Üretimde demo hesap/şifre sızıntısı riski |
| 2026-11-23 | CORS credentials | `supports_credentials=false` | API Bearer token; cookie oturumu yok |
| 2026-11-23 | CSP | Panel için geçici `'unsafe-inline'` | `panel-crud.js` inline `onclick` kullanıyor; sıkılaştırma TODO |
| 2026-11-23 | `exists` validasyonu | `TenantScoped::exists()` | Laravel `exists:` Eloquent scope kullanmaz; tenant kaçırma riski |
| 2026-11-23 | `public/build` | Git'e commit | Vite olmadan panel son CSS/JS ile açılsın |
