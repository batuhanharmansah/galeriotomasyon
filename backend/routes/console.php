<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('galeri:dispatch-reminders')->hourly();
Schedule::command('galeri:generate-recurring-transactions')->hourly();
Schedule::command('galeri:prune-audit-logs')->weeklyOn(0, '03:10');
