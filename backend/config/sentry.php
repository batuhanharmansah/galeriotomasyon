<?php

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

/**
 * Sentry (sentry/sentry-laravel). SENTRY_LARAVEL_DSN boşsa SDK tamamen devre dışıdır (no-op);
 * yerel geliştirme ve testlerde DSN tanımlamayın. Yalnızca değiştirdiğimiz anahtarlar burada —
 * geri kalanı paketin varsayılanlarından gelir (vendor/sentry/sentry-laravel/config/sentry.php).
 *
 * KVKK: PII (IP, çerez, kullanıcı e-postası) gönderilmez.
 */
return [
    'dsn' => env('SENTRY_LARAVEL_DSN', env('SENTRY_DSN')),

    'release' => env('SENTRY_RELEASE'),

    'environment' => env('SENTRY_ENVIRONMENT', env('APP_ENV', 'production')),

    'send_default_pii' => false,

    // Performans izleme kapalı varsayılan; ihtiyaç halinde 0.05–0.1 gibi bir oran verin.
    'traces_sample_rate' => (float) env('SENTRY_TRACES_SAMPLE_RATE', 0.0),

    // Doğrulama hataları ve 4xx beklenen davranıştır; Sentry'yi doldurmasın.
    'ignore_exceptions' => [
        ValidationException::class,
        AuthenticationException::class,
        AuthorizationException::class,
        NotFoundHttpException::class,
        TooManyRequestsHttpException::class,
    ],
];
