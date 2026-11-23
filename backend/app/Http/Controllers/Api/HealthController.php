<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Health\HealthChecker;
use Illuminate\Http\JsonResponse;

/**
 * GET /api/health — uptime izleme için herkese açık, kimlik doğrulamasız uç.
 * Yalnızca ok/fail döner; sürüm, ortam, host, hata mesajı veya sır içermez.
 * (Laravel'in hafif canlılık ucu GET /up ayrıca durur.)
 */
class HealthController extends Controller
{
    public function __invoke(HealthChecker $checker): JsonResponse
    {
        $report = $checker->run();

        return response()
            ->json([
                'status' => $report['status'],
                'checks' => $report['checks'],
                'timestamp' => now('UTC')->toIso8601String(),
            ], $report['status'] === HealthChecker::OK ? 200 : 503)
            ->header('Cache-Control', 'no-store, private');
    }
}
