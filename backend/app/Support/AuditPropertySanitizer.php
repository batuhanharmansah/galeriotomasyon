<?php

namespace App\Support;

/**
 * Denetim günlüğüne yazılacak özellikleri temizler:
 *  - Sır niteliğindeki alanlar (parola, token, anahtar…) tamamen [REDACTED] olur.
 *  - Kişisel veriler (e-posta, telefon, TC no, IBAN, vergi no…) maskelenir; kayıt hâlâ
 *    "hangi alan değişti" bilgisini taşır ama ham PII saklanmaz (KVKK veri minimizasyonu).
 *
 * Serbest metin alanlarındaki (örn. notes) PII tespit edilemez; bkz. docs/OPERATIONS.md.
 */
final class AuditPropertySanitizer
{
    public const REDACTED = '[REDACTED]';

    private const MAX_DEPTH = 6;

    /** Anahtar adında bu parçalardan biri geçerse değer tamamen gizlenir. */
    private const SECRET_KEY_FRAGMENTS = [
        'password', 'passwd', 'secret', 'token', 'authorization', 'api_key', 'apikey',
        'private_key', 'signature', 'cvv', 'card_number',
    ];

    /** Tam eşleşen kişisel veri anahtarları → maskelenir. */
    private const PII_KEYS = [
        'email', 'phone', 'phone_number', 'mobile', 'tc_no', 'tckn', 'identity_no', 'national_id',
        'tax_id', 'tax_no', 'iban', 'address',
    ];

    /**
     * @param  array<array-key, mixed>  $properties
     * @return array<array-key, mixed>
     */
    public static function sanitize(array $properties, int $depth = 0): array
    {
        if ($depth >= self::MAX_DEPTH) {
            return [];
        }

        $clean = [];

        foreach ($properties as $key => $value) {
            $name = is_string($key) ? strtolower($key) : null;

            if ($name !== null && self::isSecretKey($name)) {
                $clean[$key] = self::REDACTED;

                continue;
            }

            if (is_array($value)) {
                $clean[$key] = self::sanitize($value, $depth + 1);

                continue;
            }

            if ($name !== null && in_array($name, self::PII_KEYS, true) && is_scalar($value) && $value !== '') {
                $clean[$key] = self::mask($name, (string) $value);

                continue;
            }

            $clean[$key] = $value;
        }

        return $clean;
    }

    private static function isSecretKey(string $name): bool
    {
        foreach (self::SECRET_KEY_FRAGMENTS as $fragment) {
            if (str_contains($name, $fragment)) {
                return true;
            }
        }

        return false;
    }

    private static function mask(string $key, string $value): string
    {
        if ($key === 'email' && str_contains($value, '@')) {
            [$local, $domain] = explode('@', $value, 2);

            return mb_substr($local, 0, 1).'***@'.$domain;
        }

        $length = mb_strlen($value);
        $visible = $length > 6 ? 2 : 0;

        return str_repeat('*', max(3, $length - $visible)).($visible > 0 ? mb_substr($value, -$visible) : '');
    }
}
