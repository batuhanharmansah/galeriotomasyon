<?php

namespace App\Console\Commands;

use App\Services\Backup\BackupService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class BackupDatabaseCommand extends Command
{
    protected $signature = 'galeri:backup-database
        {--no-files : storage/app/public arşivini atla (yalnızca veritabanı)}';

    protected $description = 'Veritabanı (mysqldump / SQLite) ve yüklenen dosyaları (storage/app/public) yedekler; eski yedekleri rotasyonla siler.';

    public function handle(): int
    {
        if (! config('galeri.backup.enabled')) {
            $this->warn('Yedekleme devre dışı (BACKUP_ENABLED=false).');

            return self::SUCCESS;
        }

        $startedAt = microtime(true);

        try {
            $result = BackupService::fromConfig()->run(
                includeFiles: ! $this->option('no-files') && (bool) config('galeri.backup.include_files'),
            );
        } catch (Throwable $e) {
            $this->handleFailure($e);

            return self::FAILURE;
        }

        $durationMs = (int) round((microtime(true) - $startedAt) * 1000);

        Log::info('galeri.backup.completed', [
            'database_file' => basename($result->databaseFile),
            'database_bytes' => $result->databaseBytes,
            'files_archive' => $result->filesArchive !== null ? basename($result->filesArchive) : null,
            'files_bytes' => $result->filesBytes,
            'pruned_count' => count($result->prunedFiles),
            'duration_ms' => $durationMs,
        ]);

        $this->info('Veritabanı yedeği: '.basename($result->databaseFile).' ('.$this->humanSize($result->databaseBytes).')');
        $this->info($result->filesArchive !== null
            ? 'Dosya arşivi: '.basename($result->filesArchive).' ('.$this->humanSize($result->filesBytes).')'
            : 'Dosya arşivi: atlandı (kapalı veya dizin boş).');
        $this->line('Rotasyonla silinen dosya: '.count($result->prunedFiles));

        return self::SUCCESS;
    }

    private function handleFailure(Throwable $e): void
    {
        // Parola/DSN içermeyen bağlam; stack trace yalnızca sunucu logunda/Sentry'de.
        Log::error('galeri.backup.failed', [
            'error' => $e->getMessage(),
            'exception' => $e,
        ]);

        $this->error('Yedekleme BAŞARISIZ: '.$e->getMessage());

        $recipient = config('galeri.backup.notify_email');
        if (! is_string($recipient) || $recipient === '') {
            return;
        }

        try {
            $app = config('app.name');
            $body = "{$app} yedekleme işlemi başarısız oldu.\n\n"
                .'Zaman (UTC): '.now('UTC')->toDateTimeString()."\n"
                .'Sunucu: '.gethostname()."\n"
                .'Hata: '.$e->getMessage()."\n\n"
                .'Ayrıntı için storage/logs/laravel-*.log dosyasında "galeri.backup.failed" kaydına bakın.';

            Mail::raw($body, function ($message) use ($recipient, $app): void {
                $message->to($recipient)->subject("[{$app}] Yedekleme BAŞARISIZ");
            });
        } catch (Throwable $mailError) {
            Log::error('galeri.backup.notify_failed', ['error' => $mailError->getMessage()]);
        }
    }

    private function humanSize(int $bytes): string
    {
        return $bytes >= 1048576
            ? number_format($bytes / 1048576, 2).' MB'
            : number_format($bytes / 1024, 1).' KB';
    }
}
