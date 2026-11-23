<?php

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Liste uçları için ortak sayfalama / arama parametresi yardımcıları.
 *
 * Yanıt biçimi Laravel paginator JSON'u olarak kalır (data + links + meta alanları).
 */
final class Pagination
{
    public const DEFAULT_PER_PAGE = 25;

    public const MIN_PER_PAGE = 1;

    public const MAX_PER_PAGE = 100;

    public const MAX_SEARCH_LENGTH = 100;

    /**
     * `?per_page=` değerini [MIN_PER_PAGE, MAX_PER_PAGE] aralığına sıkıştırır.
     * Geçersiz / sayısal olmayan değerlerde varsayılan kullanılır.
     */
    public static function perPage(Request $request, int $default = self::DEFAULT_PER_PAGE): int
    {
        $raw = $request->query('per_page');

        if ($raw === null || $raw === '' || ! is_numeric($raw)) {
            $value = $default;
        } else {
            $value = (int) $raw;
        }

        return min(self::MAX_PER_PAGE, max(self::MIN_PER_PAGE, $value));
    }

    /**
     * `?q=` arama ifadesini kırpar ve uzunluğunu sınırlar; boşsa null döner.
     */
    public static function searchTerm(Request $request): ?string
    {
        $raw = $request->query('q');

        if (! is_string($raw)) {
            return null;
        }

        $term = trim($raw);

        if ($term === '') {
            return null;
        }

        return mb_substr($term, 0, self::MAX_SEARCH_LENGTH);
    }

    /** LIKE kaçış karakteri; MySQL ve SQLite'ta `ESCAPE` ile aynı şekilde çalışır. */
    private const LIKE_ESCAPE = '!';

    /**
     * LIKE joker karakterlerini (%, _) ve kaçış karakterini kaçırarak `%terim%` kalıbı üretir.
     * `likeSql()` ile birlikte kullanılmalıdır.
     */
    public static function likePattern(string $term): string
    {
        return '%'.self::escapeLike($term).'%';
    }

    /**
     * `whereRaw()` için "kolon LIKE ? ESCAPE '!'" ifadesi. `$column` yalnızca koddaki sabit kolon adı olmalı,
     * kullanıcı girdisi ASLA verilmemelidir (kullanıcı girdisi `likePattern()` ile bağlama parametresi olarak gider).
     */
    public static function likeSql(string $column): string
    {
        return $column." LIKE ? ESCAPE '".self::LIKE_ESCAPE."'";
    }

    private static function escapeLike(string $term): string
    {
        return strtr($term, [
            self::LIKE_ESCAPE => self::LIKE_ESCAPE.self::LIKE_ESCAPE,
            '%' => self::LIKE_ESCAPE.'%',
            '_' => self::LIKE_ESCAPE.'_',
        ]);
    }
}
