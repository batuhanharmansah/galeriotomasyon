<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * TRY bazlı döviz kurları. Ücretsiz, anahtar gerektirmeyen open.er-api.com
 * servisinden çekilip 6 saat önbelleklenir. Dış servise ulaşılamazsa (örn.
 * kapalı ağ) sessizce boş/başarısız durum döner — mobil bunu ErrorBanner ile
 * gösterir, uygulamanın geri kalanını etkilemez.
 */
class ExchangeRateController extends Controller
{
    private const MAJOR_CODES = ['USD', 'EUR', 'GBP', 'JPY', 'CHF'];

    public function __invoke(): JsonResponse
    {
        $payload = Cache::remember('exchange-rates:try', 6 * 3600, function (): ?array {
            try {
                $res = Http::timeout(6)->get('https://open.er-api.com/v6/latest/TRY');
                if (! $res->ok()) {
                    return null;
                }
                $json = $res->json();
                if (($json['result'] ?? null) !== 'success' || ! isset($json['rates'])) {
                    return null;
                }

                return [
                    'updated_at' => $json['time_last_update_utc'] ?? now()->toIso8601String(),
                    'rates' => $json['rates'],
                ];
            } catch (\Throwable) {
                return null;
            }
        });

        if (! $payload) {
            return response()->json([
                'message' => 'Döviz kurlarına şu anda ulaşılamıyor.',
            ], 503);
        }

        $rates = collect($payload['rates'])
            ->filter(fn ($rate, $code) => in_array($code, self::MAJOR_CODES, true) && (float) $rate > 0)
            ->map(fn ($rate, $code) => [
                'code' => $code,
                // API TRY bazlı 1 TRY = X yabancı para veriyor; ekranda "1 birim = ? TRY" istiyoruz.
                'try_equivalent' => round(1 / (float) $rate, 4),
            ])
            ->values();

        return response()->json([
            'updated_at' => $payload['updated_at'],
            'base' => 'TRY',
            'rates' => $rates,
        ]);
    }
}
