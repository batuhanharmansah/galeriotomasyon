<?php

namespace App\Console\Commands;

use App\Models\AuditLog;
use Carbon\Carbon;
use Illuminate\Console\Command;

class PruneAuditLogsCommand extends Command
{
    protected $signature = 'galeri:prune-audit-logs {--dry-run : Silinecek kayıt sayısını göster}';

    protected $description = 'Denetim günlüğünde saklama süresini aşan kayıtları siler (KVKK / depolama politikası).';

    public function handle(): int
    {
        $days = max(30, (int) config('galeri.audit_log_retention_days', 365));
        $cutoff = Carbon::now()->subDays($days);

        $q = AuditLog::query()->where('created_at', '<', $cutoff);
        $count = $q->count();

        if ($this->option('dry-run')) {
            $this->info("Silinecek kayıt: {$count} ({$days} günden eski, kesim: {$cutoff->toDateTimeString()})");

            return self::SUCCESS;
        }

        $deleted = $q->delete();
        $this->info("Silinen denetim kaydı: {$deleted}");

        return self::SUCCESS;
    }
}
