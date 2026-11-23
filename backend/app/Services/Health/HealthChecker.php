<?php

namespace App\Services\Health;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Altyapı sağlık kontrolleri (DB, cache, kuyruk, depolama).
 *
 * Dışarıya yalnızca "ok" / "fail" döner; hata ayrıntıları (host, sorgu, yol vb.)
 * sızmaması için sadece sunucu loguna yazılır.
 */
class HealthChecker
{
    public const OK = 'ok';

    public const FAIL = 'fail';

    /**
     * @return array{status: string, checks: array<string, string>}
     */
    public function run(): array
    {
        $checks = [
            'database' => $this->guard('database', fn () => $this->checkDatabase()),
            'cache' => $this->guard('cache', fn () => $this->checkCache()),
            'queue' => $this->guard('queue', fn () => $this->checkQueue()),
            'storage' => $this->guard('storage', fn () => $this->checkStorage()),
        ];

        $healthy = ! in_array(self::FAIL, $checks, true);

        return [
            'status' => $healthy ? self::OK : 'degraded',
            'checks' => $checks,
        ];
    }

    private function checkDatabase(): void
    {
        DB::select('select 1');
    }

    private function checkCache(): void
    {
        $key = 'health:probe:'.Str::random(12);
        $value = Str::random(16);

        Cache::put($key, $value, 10);
        $read = Cache::get($key);
        Cache::forget($key);

        if ($read !== $value) {
            throw new HealthCheckFailed('Cache okuma/yazma tutarsız.');
        }
    }

    private function checkQueue(): void
    {
        $connectionName = (string) config('queue.default');

        // Bağlantı erişilebilir mi? (database: COUNT sorgusu, redis: komut)
        Queue::connection($connectionName)->size();

        // Worker çalışmıyorsa işler birikir: database kuyruğunda bekleyen en eski iş yaşlanır.
        if (config("queue.connections.{$connectionName}.driver") !== 'database') {
            return;
        }

        $table = (string) config("queue.connections.{$connectionName}.table", 'jobs');
        $dbConnection = config("queue.connections.{$connectionName}.connection");
        $stallSeconds = (int) config('galeri.health.queue_stall_seconds', 300);

        $stalled = DB::connection($dbConnection)->table($table)
            ->whereNull('reserved_at')
            ->where('available_at', '<=', now()->subSeconds($stallSeconds)->getTimestamp())
            ->exists();

        if ($stalled) {
            throw new HealthCheckFailed("Kuyrukta {$stallSeconds} sn'den uzun süredir bekleyen iş var (worker çalışmıyor olabilir).");
        }
    }

    private function checkStorage(): void
    {
        foreach (['local', 'public'] as $diskName) {
            $disk = Storage::disk($diskName);
            $path = '.health-probe-'.Str::random(10);

            if (! $disk->put($path, 'ok')) {
                throw new HealthCheckFailed("'{$diskName}' diskine yazılamıyor.");
            }

            $readable = $disk->get($path) === 'ok';
            $disk->delete($path);

            if (! $readable) {
                throw new HealthCheckFailed("'{$diskName}' diski okunamıyor.");
            }
        }

        if (! is_writable(storage_path('logs'))) {
            throw new HealthCheckFailed('storage/logs yazılabilir değil.');
        }
    }

    /**
     * @param  callable(): void  $check
     */
    private function guard(string $name, callable $check): string
    {
        try {
            $check();

            return self::OK;
        } catch (Throwable $e) {
            Log::warning('galeri.health.check_failed', [
                'check' => $name,
                'error' => $e::class.': '.$e->getMessage(),
            ]);

            return self::FAIL;
        }
    }
}
