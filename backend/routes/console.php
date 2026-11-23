<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
|--------------------------------------------------------------------------
| Zamanlanmış işler (sunucuda cron: `* * * * * php artisan schedule:run`)
|--------------------------------------------------------------------------
| Çoklu sunucuda tek çalışma için onOneServer() cache kilidi kullanır
| (CACHE_STORE=database/redis). Saatler UTC'dir (config/app.php timezone).
| Ayrıntı: docs/OPERATIONS.md
*/

Schedule::command('galeri:dispatch-reminders')->hourly()->withoutOverlapping()->onOneServer();

// Düzenli işlemler (kira, maaş, abonelik vb.) — saatlik, çift üretim runner'da engellenir.
Schedule::command('galeri:generate-recurring-transactions')->hourly()->withoutOverlapping()->onOneServer();

// Günlük yedek (DB + storage/app/public). Başarısızlık: log + BACKUP_NOTIFY_EMAIL.
Schedule::command('galeri:backup-database')
    ->dailyAt((string) config('galeri.backup.schedule_time', '02:30'))
    ->withoutOverlapping(120)
    ->onOneServer();

// Denetim günlüğü saklama süresi (AUDIT_LOG_RETENTION_DAYS) — günlük.
Schedule::command('galeri:prune-audit-logs')->dailyAt('03:10')->onOneServer();

// 30 günden eski başarısız kuyruk kayıtları.
Schedule::command('queue:prune-failed', ['--hours' => 720])->dailyAt('03:20')->onOneServer();
