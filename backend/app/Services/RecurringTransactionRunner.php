<?php

namespace App\Services;

use App\Models\RecurringTransaction;
use App\Models\TreasuryAccount;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * "Yenilenen işlemler" (tekrarlanan) ve "tek seferlik ileri tarihli işlemler"
 * (frequency = 'once') için vadesi gelen kayıtları üretir: bir TreasuryMovement
 * oluşturur, ilgili kasa/banka hesabının bakiyesini günceller ve bir sonraki
 * çalışma zamanını ilerletir.
 */
class RecurringTransactionRunner
{
    public static function runDue(?Carbon $now = null): int
    {
        $now = $now ?? now();
        $generated = 0;

        RecurringTransaction::query()
            ->withoutGlobalScopes()
            ->where('is_active', true)
            ->where('next_run_at', '<=', $now)
            ->with('treasuryAccount')
            ->each(function (RecurringTransaction $rt) use (&$generated, $now): void {
                $account = $rt->treasuryAccount;
                if (! $account) {
                    $rt->forceFill(['is_active' => false])->save();

                    return;
                }

                DB::transaction(function () use ($rt, $account): void {
                    $signed = $rt->direction === 'in' ? (float) $rt->amount : -1 * (float) $rt->amount;
                    $account->movements()->create([
                        'tenant_id' => $rt->tenant_id,
                        'occurred_at' => $rt->next_run_at,
                        'direction' => $rt->direction,
                        'amount' => $rt->amount,
                        'description' => $rt->name.($rt->description ? ' — '.$rt->description : ''),
                        'reference_type' => RecurringTransaction::class,
                        'reference_id' => $rt->id,
                    ]);
                    $account->increment('current_balance', $signed);
                });

                $generated++;

                $next = self::nextOccurrence($rt->next_run_at instanceof Carbon ? $rt->next_run_at : Carbon::parse($rt->next_run_at), $rt->frequency, (int) ($rt->day_of_month ?? 1));

                $stops = $rt->frequency === 'once'
                    || ($rt->end_date && $next->startOfDay()->gt(Carbon::parse($rt->end_date)->endOfDay()));

                $rt->forceFill([
                    'last_generated_at' => $now,
                    'next_run_at' => $next,
                    'is_active' => ! $stops,
                ])->save();
            });

        return $generated;
    }

    public static function nextOccurrence(Carbon $from, string $frequency, int $dayOfMonth = 1): Carbon
    {
        return match ($frequency) {
            'daily' => $from->copy()->addDay(),
            'weekly' => $from->copy()->addWeek(),
            'monthly' => $from->copy()->addMonthNoOverflow()->day(min(max($dayOfMonth, 1), 28)),
            'yearly' => $from->copy()->addYearNoOverflow(),
            default => $from->copy()->addYears(100), // 'once' — bir daha çalışmasın
        };
    }
}
