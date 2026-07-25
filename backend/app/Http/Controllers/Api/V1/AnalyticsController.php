<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\Vehicle;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AnalyticsController extends Controller
{
    /**
     * İki tarih aralığının satış kârı, gider ve net tahminini yan yana döndürür.
     */
    public function profitCompare(Request $request): JsonResponse
    {
        $data = $request->validate([
            'a_from' => ['required', 'date'],
            'a_to' => ['required', 'date', 'after_or_equal:a_from'],
            'b_from' => ['required', 'date'],
            'b_to' => ['required', 'date', 'after_or_equal:b_from'],
        ]);

        $aFrom = Carbon::parse($data['a_from'])->startOfDay();
        $aTo = Carbon::parse($data['a_to'])->endOfDay();
        $bFrom = Carbon::parse($data['b_from'])->startOfDay();
        $bTo = Carbon::parse($data['b_to'])->endOfDay();

        return response()->json([
            'a' => $this->periodMetrics($aFrom, $aTo),
            'b' => $this->periodMetrics($bFrom, $bTo),
        ]);
    }

    /**
     * En fazla dört aracın özetini ve tahmini kârı döndürür (satış + masraflar).
     *
     * @return array<string, mixed>
     */
    public function vehicleCompare(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'string', 'max:64'],
        ]);

        $ids = collect(explode(',', $data['ids']))
            ->map(fn (string $s) => (int) trim($s))
            ->filter(fn (int $id) => $id > 0)
            ->unique()
            ->take(4)
            ->values()
            ->all();

        if ($ids === []) {
            return response()->json(['vehicles' => []]);
        }

        $rows = Vehicle::query()
            ->whereIn('id', $ids)
            ->withSum('expenses as expenses_sum', 'amount')
            ->get();

        $vehicles = $rows->map(function (Vehicle $v) {
            $exp = (float) ($v->expenses_sum ?? 0);
            $sale = $v->sale_price !== null ? (float) $v->sale_price : null;
            $purchase = (float) $v->purchase_price;
            $est = $sale !== null ? round($sale - $purchase - $exp, 2) : null;

            return [
                'id' => $v->id,
                'plate' => $v->plate,
                'status' => $v->status,
                'km' => $v->km,
                'purchase_price' => round($purchase, 2),
                'sale_price' => $sale !== null ? round($sale, 2) : null,
                'expense_total' => round($exp, 2),
                'estimated_profit' => $est,
                'purchased_at' => $v->purchased_at?->toIso8601String(),
                'sold_at' => $v->sold_at?->toIso8601String(),
            ];
        })->values()->all();

        return response()->json(['vehicles' => $vehicles]);
    }

    /**
     * @return array<string, mixed>
     */
    private function periodMetrics(Carbon $from, Carbon $to): array
    {
        $vehicleProfit = Vehicle::query()
            ->where('status', 'sold')
            ->whereNotNull('sale_price')
            ->whereBetween('sold_at', [$from, $to])
            ->get()
            ->sum(fn (Vehicle $v) => $v->computedProfit() ?? 0);

        $expenseTotal = (float) Expense::query()->whereBetween('occurred_at', [$from, $to])->sum('amount');
        $soldCount = Vehicle::query()->where('status', 'sold')->whereBetween('sold_at', [$from, $to])->count();

        return [
            'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'profit_from_sold_vehicles' => round((float) $vehicleProfit, 2),
            'expense_total' => round($expenseTotal, 2),
            'net_estimate' => round((float) $vehicleProfit - $expenseTotal, 2),
            'vehicles_sold' => $soldCount,
        ];
    }
}
