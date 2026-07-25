<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\TreasuryMovement;
use App\Models\Vehicle;
use App\Models\VehicleSale;
use App\Support\FinancialVisibility;
use App\Support\TenantContext;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Günlük kapanış özeti: istenen günün tüm alımlarını, satışlarını, masraflarını
 * ve kasa hareketlerini toplu döndürür. Eski tarihler için sorgulanabilir.
 */
class DailyCloseController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $tenantId = TenantContext::id();
        abort_if(! $tenantId, 403);

        $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $date = $request->input('date')
            ? CarbonImmutable::createFromFormat('Y-m-d', (string) $request->input('date'))
            : CarbonImmutable::now()->startOfDay();
        $date = $date->startOfDay();

        $from = $date;
        $to = $date->endOfDay();

        $canFin = FinancialVisibility::allowed($request);

        $purchases = $this->collectPurchases($from, $to, $canFin);
        $sales = $this->collectSales($from, $to, $canFin);
        $expenses = $this->collectExpenses($from, $to, $canFin);
        $movements = $this->collectMovements($from, $to, $canFin);

        $totals = [
            'purchase_total' => $canFin
                ? round((float) array_sum(array_column($purchases, 'amount')), 2)
                : null,
            'sale_total' => $canFin
                ? round((float) array_sum(array_column($sales, 'amount')), 2)
                : null,
            'expense_total' => $canFin
                ? round((float) array_sum(array_column($expenses, 'amount')), 2)
                : null,
            'cash_in' => $canFin
                ? round((float) array_sum(array_map(
                    static fn (array $m): float => $m['direction'] === 'in' ? (float) $m['amount'] : 0.0,
                    $movements,
                )), 2)
                : null,
            'cash_out' => $canFin
                ? round((float) array_sum(array_map(
                    static fn (array $m): float => $m['direction'] === 'out' ? (float) $m['amount'] : 0.0,
                    $movements,
                )), 2)
                : null,
        ];

        $totals['net_cash'] = $canFin
            ? round((float) ($totals['cash_in'] - $totals['cash_out']), 2)
            : null;

        return response()->json([
            'date' => $date->toDateString(),
            'previous_date' => $date->subDay()->toDateString(),
            'next_date' => $date->addDay()->toDateString(),
            'is_today' => $date->isSameDay(CarbonImmutable::now()),
            'financials_visible' => $canFin,
            'totals' => $totals,
            'counts' => [
                'purchases' => count($purchases),
                'sales' => count($sales),
                'expenses' => count($expenses),
                'movements' => count($movements),
            ],
            'purchases' => $purchases,
            'sales' => $sales,
            'expenses' => $expenses,
            'movements' => $movements,
        ]);
    }

    /** @return list<array<string, mixed>> */
    private function collectPurchases(CarbonImmutable $from, CarbonImmutable $to, bool $canFin): array
    {
        $rows = Vehicle::query()
            ->whereBetween('purchased_at', [$from, $to])
            ->orderBy('purchased_at')
            ->get();

        return $rows->map(function (Vehicle $v) use ($canFin): array {
            return [
                'id' => $v->id,
                'plate' => $v->plate,
                'vin' => $v->vin,
                'invoice_no' => $v->purchase_invoice_no,
                'purchased_at' => $v->purchased_at?->toIso8601String(),
                'amount' => $canFin ? (float) $v->purchase_price : null,
                'notes' => $v->notes,
            ];
        })->values()->all();
    }

    /** @return list<array<string, mixed>> */
    private function collectSales(CarbonImmutable $from, CarbonImmutable $to, bool $canFin): array
    {
        $rows = VehicleSale::query()
            ->with(['vehicle:id,plate', 'contact:id,name', 'treasuryAccount:id,name'])
            ->whereBetween('sold_at', [$from, $to])
            ->orderBy('sold_at')
            ->get();

        return $rows->map(function (VehicleSale $s) use ($canFin): array {
            return [
                'id' => $s->id,
                'plate' => $s->vehicle?->plate,
                'vehicle_id' => $s->vehicle_id,
                'contact_name' => $s->contact?->name,
                'treasury_account_name' => $s->treasuryAccount?->name,
                'invoice_no' => $s->sale_invoice_no,
                'sold_at' => $s->sold_at?->toIso8601String(),
                'payment_method' => $s->payment_method,
                'amount' => $canFin ? (float) $s->sale_price : null,
                'notes' => $s->notes,
            ];
        })->values()->all();
    }

    /** @return list<array<string, mixed>> */
    private function collectExpenses(CarbonImmutable $from, CarbonImmutable $to, bool $canFin): array
    {
        $rows = Expense::query()
            ->with(['category:id,name', 'vehicle:id,plate', 'treasuryAccount:id,name', 'contact:id,name'])
            ->whereBetween('occurred_at', [$from, $to])
            ->orderBy('occurred_at')
            ->get();

        return $rows->map(function (Expense $e) use ($canFin): array {
            return [
                'id' => $e->id,
                'category_name' => $e->category?->name,
                'vehicle_plate' => $e->vehicle?->plate,
                'treasury_account_name' => $e->treasuryAccount?->name,
                'contact_name' => $e->contact?->name,
                'occurred_at' => $e->occurred_at?->toIso8601String(),
                'description' => $e->description,
                'amount' => $canFin ? (float) $e->amount : null,
            ];
        })->values()->all();
    }

    /** @return list<array<string, mixed>> */
    private function collectMovements(CarbonImmutable $from, CarbonImmutable $to, bool $canFin): array
    {
        $rows = TreasuryMovement::query()
            ->with(['account:id,name,type'])
            ->whereBetween('occurred_at', [$from, $to])
            ->orderBy('occurred_at')
            ->get();

        return $rows->map(function (TreasuryMovement $m) use ($canFin): array {
            return [
                'id' => $m->id,
                'account_name' => $m->account?->name,
                'account_type' => $m->account?->type,
                'direction' => $m->direction,
                'occurred_at' => $m->occurred_at?->toIso8601String(),
                'description' => $m->description,
                'amount' => $canFin ? (float) $m->amount : null,
            ];
        })->values()->all();
    }
}
