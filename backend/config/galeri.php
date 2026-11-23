<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Dashboard önbellek süresi (saniye)
    |--------------------------------------------------------------------------
    | Kiracı + tarih aralığı başına ayrı anahtar. Kısa TTL ile veri tazeliği dengelenir.
    */
    'dashboard_cache_ttl' => (int) env('DASHBOARD_CACHE_TTL', 90),

    /*
    |--------------------------------------------------------------------------
    | Denetim günlüğü saklama (gün)
    |--------------------------------------------------------------------------
    | `php artisan galeri:prune-audit-logs` komutu bu süreden eski kayıtları siler.
    */
    'audit_log_retention_days' => (int) env('AUDIT_LOG_RETENTION_DAYS', 365),

    /*
    |--------------------------------------------------------------------------
    | Yedekleme (php artisan galeri:backup-database)
    |--------------------------------------------------------------------------
    | path: yedeklerin yazıldığı dizin. storage/app/public dışında tutulmalı
    |       (web'den erişilemez ve arşive kendini dahil etmez).
    | retention_days: bundan eski yedek dosyaları başarılı bir yedekten sonra silinir.
    | notify_email: yedek BAŞARISIZ olursa e-posta gider (boşsa yalnızca log/Sentry).
    */
    'backup' => [
        'enabled' => (bool) env('BACKUP_ENABLED', true),
        'path' => env('BACKUP_PATH') ?: storage_path('app/backups'),
        'retention_days' => max(1, (int) env('BACKUP_RETENTION_DAYS', 14)),
        'include_files' => (bool) env('BACKUP_INCLUDE_FILES', true),
        'schedule_time' => env('BACKUP_SCHEDULE_TIME', '02:30'),
        'mysqldump_binary' => env('BACKUP_MYSQLDUMP_BINARY', 'mysqldump'),
        'process_timeout' => max(60, (int) env('BACKUP_PROCESS_TIMEOUT', 1800)),
        'notify_email' => env('BACKUP_NOTIFY_EMAIL'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Sağlık ucu (GET /api/health)
    |--------------------------------------------------------------------------
    | queue_stall_seconds: `database` kuyruğunda işlenmeyi bekleyen en eski iş bu
    | süreden eskiyse worker çalışmıyor sayılır (health = 503).
    */
    'health' => [
        'queue_stall_seconds' => max(60, (int) env('HEALTH_QUEUE_STALL_SECONDS', 300)),
    ],

    /*
    |--------------------------------------------------------------------------
    | Hukuki metinler / KVKK
    |--------------------------------------------------------------------------
    | `terms_version`: Kullanım Koşulları / Aydınlatma metni sürümü. Metin değiştiğinde
    | bu değeri artırın; kullanıcılar bir sonraki girişte yeniden onay verir.
    | `legal.*`: Taslak sayfalarda görünen veri sorumlusu bilgileri (avukat onayı sonrası doldurun).
    */
    'terms_version' => (string) env('TERMS_VERSION', '2026-11-23-taslak'),

    'legal' => [
        'company_name' => (string) env('LEGAL_COMPANY_NAME', '[ŞİRKET ÜNVANI]'),
        'company_address' => (string) env('LEGAL_COMPANY_ADDRESS', '[ADRES]'),
        'mersis_no' => (string) env('LEGAL_MERSIS_NO', '[MERSİS NO]'),
        'contact_email' => (string) env('LEGAL_CONTACT_EMAIL', '[KVKK BAŞVURU E-POSTASI]'),
        'kep_address' => (string) env('LEGAL_KEP_ADDRESS', '[KEP ADRESİ]'),
        'last_updated' => (string) env('LEGAL_LAST_UPDATED', '2026-11-23'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Araç hatırlatmaları (trafik / kasko / muayene / MTV)
    |--------------------------------------------------------------------------
    | Bitiş veya vade tarihinden kaç gün önce bildirim zamanı (notify_at) kurulur.
    | Ufuk: bu kadar günden sonraki tarihler için hatırlatma satırı oluşturulmaz.
    */
    'reminder_notify_days_before' => (int) env('REMINDER_NOTIFY_DAYS_BEFORE', 14),

    'vehicle_reminder_horizon_days' => (int) env('VEHICLE_REMINDER_HORIZON_DAYS', 120),

    /*
    |--------------------------------------------------------------------------
    | Kayıt / kurulum ücreti (süper admin referansı)
    |--------------------------------------------------------------------------
    | Galeri başına tahsil referansı (TRY). Her tenant satırında ayrı işlenir.
    */
    'registration_fee_default_amount' => (float) env('REGISTRATION_FEE_DEFAULT_AMOUNT', 1000),

    /*
    |--------------------------------------------------------------------------
    | Standard plan — aylık ücret (TRY)
    |--------------------------------------------------------------------------
    | Yeni oluşturulan aboneliklerde kullanılır (firstOrCreate yalnızca plan yoksa doldurur).
    */
    'standard_plan_price_monthly' => (float) env('STANDARD_PLAN_PRICE_MONTHLY', 1000),

    /*
    |--------------------------------------------------------------------------
    | Ödeme webhook imza sırrı
    |--------------------------------------------------------------------------
    | Boşsa PaymentWebhookController fail-closed (503). HMAC-SHA256 ile
    | X-Payment-Signature doğrulanır. Gerçek sağlayıcı entegrasyonu bekleniyor.
    */
    'payment_webhook_secret' => (string) env('PAYMENT_WEBHOOK_SECRET', ''),

];
