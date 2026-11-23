<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS)
    |--------------------------------------------------------------------------
    |
    | CORS_ALLOWED_ORIGINS: virgülle ayrılmış origin listesi.
    | Örn: https://panel.ornek.com,https://admin.ornek.com
    | Mobil (Expo/RN) genelde Origin göndermez; credentials:false ile uyumludur.
    |
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', '*')),
    ))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // Bearer token kullanıyoruz; cookie tabanlı oturum yok → credentials false.
    'supports_credentials' => false,

];
