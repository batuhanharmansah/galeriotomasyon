<?php

namespace App\Services;

use App\Models\Expense;
use App\Models\TreasuryMovement;
use App\Models\Vehicle;
use Carbon\Carbon;
use Illuminate\Validation\ValidationException;

final class FinancialPeriodReportBuilder
{
    /**
     * @return array{0: Carbon, 1: Carbon}
     */
    public static function resolveRange(
        ?string $period,
        ?Carbon $anchor,
        ?Carbon $fromInput,
        ?Carbon $toInput,
    ): array {
        $anchor ??= now();
        $period = $period ?: 'custom';

        if ($period === 'week') {
            $from = $anchor->copy()->startOfWeek();
            $to = $anchor->copy()->endOfWeek();
        } elseif ($period === 'month') {
            $from = $anchor->copy()->startOfMonth();
            $to = $anchor->copy()->endOfMonth();
        } elseif ($period === 'year') {
            $from = $anchor->copy()->startOfYear();
            $to = $anchor->copy()->endOfYear();
        } else {
            $from = $fromInput ?? now()->copy()->startOfMonth();
            $to = $toInput ?? now()->copy()->endOfMonth();
        }

        $from = $from->copy()->startOfDay();
        $to = $to->copy()->endOfDay();

        if ($from->gt($to)) {
            throw ValidationException::withMessages([
                'from' => 'Başlangıç tarihi bitiş tarihinden sonra olamaz.',
            ]);
        }

        return [$from, $to];
    }

    /**
     * @return array<string, mixed>
     */
    public static function build(Carbon $from, Carbon $to, int $detailLimit = 100): array
    {
        $detailLimit = max(1, min(500, $detailLimit));

        $cashIn = (float) TreasuryMovement::query()
            ->whereBetween('occurred_at', [$from, $to])
            ->where('direction', 'in')
            ->sum('amount');

        $cashOut = (float) TreasuryMovement::query()
            ->whereBetween('occurred_at', [$from, $to])
            ->where('direction', 'out')
            ->sum('amount');

        $vehicleProfit = Vehicle::query()
            ->where('status', 'sold')
            ->whereNotNull('sale_price')
            ->whereBetween('sold_at', [$from, $to])
            ->get()
            ->sum(fn (Vehicle $v) => $v->computedProfit() ?? 0);

        $expenseTotal = (float) Expense::query()->whereBetween('occurred_at', [$from, $to])->sum('amount');

        $soldCount = Vehicle::query()
            ->where('status', 'sold')
            ->whereBetween('sold_at', [$from, $to])
            ->count();

        $movements = TreasuryMovement::query()
            ->with('account:id,name')
            ->whereBetween('occurred_at', [$from, $to])
            ->orderByDesc('occurred_at')
            ->orderByDesc('id')
            ->limit($detailLimit)
            ->get()
            ->map(fn (TreasuryMovement $m) => [
                'id' => $m->id,
                'occurred_at' => $m->occurred_at->toIso8601String(),
                'direction' => $m->direction,
                'amount' => round((float) $m->amount, 2),
                'description' => $m->description,
                'account_name' => $m->account?->name,
            ])
            ->values()
            ->all();

        $expenses = Expense::query()
            ->with(['category:id,name', 'vehicle:id,plate'])
            ->whereBetween('occurred_at', [$from, $to])
            ->orderByDesc('occurred_at')
            ->limit($detailLimit)
            ->get()
            ->map(fn (Expense $e) => [
                'id' => $e->id,
                'occurred_at' => $e->occurred_at->toIso8601String(),
                'amount' => round((float) $e->amount, 2),
                'description' => $e->description,
                'category_name' => $e->category?->name,
                'vehicle_plate' => $e->vehicle?->plate,
            ])
            ->values()
            ->all();

        $movementCount = TreasuryMovement::query()
            ->whereBetween('occurred_at', [$from, $to])
            ->count();

        $expenseLineCount = Expense::query()
            ->whereBetween('occurred_at', [$from, $to])
            ->count();

        $netOperating = (float) $vehicleProfit - $expenseTotal;

        return [
            'range' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
            ],
            'treasury' => [
                'cash_in' => round($cashIn, 2),
                'cash_out' => round($cashOut, 2),
                'net_cash_movement' => round($cashIn - $cashOut, 2),
                'movement_count' => $movementCount,
                'movement_lines_shown' => count($movements),
            ],
            'vehicle_sales' => [
                'sold_count' => $soldCount,
                'profit_from_sales' => round((float) $vehicleProfit, 2),
            ],
            'expenses' => [
                'total' => round($expenseTotal, 2),
                'line_count' => $expenseLineCount,
                'lines_shown' => count($expenses),
            ],
            'profit_loss' => [
                'gross_vehicle_profit' => round((float) $vehicleProfit, 2),
                'expense_total' => round($expenseTotal, 2),
                'net_operating_estimate' => round($netOperating, 2),
            ],
            'treasury_movements' => $movements,
            'expense_lines' => $expenses,
        ];
    }
}
