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
