<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Contact;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\TreasuryAccount;
use App\Models\TreasuryMovement;
use App\Models\Vehicle;
use App\Services\UpcomingDuesBuilder;
use App\Support\AuditActionDictionary;
use App\Support\FinancialVisibility;
use App\Support\TenantContext;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $from = $request->date('from') ?? now()->startOfMonth();
        $to = $request->date('to') ?? now()->endOfMonth();

        $tenantId = TenantContext::id();
        abort_if(! $tenantId, 403);

        $user = $request->user();
        $canFin = FinancialVisibility::allowed($request);
        $canAudit = $user && ($user->is_super_admin || $user->can('audit_logs.view'));

        $cacheKey = 'dashboard:'.$tenantId.':'.$from->toDateString().':'.$to->toDateString().':'.($canFin ? '1' : '0').':'.($canAudit ? '1' : '0');

        if ($request->boolean('refresh') && config('app.debug')) {
            Cache::forget($cacheKey);
        }

        $ttl = max(15, (int) config('galeri.dashboard_cache_ttl', 90));

        $payload = Cache::remember($cacheKey, $ttl, fn () => $this->buildDashboardPayload($from, $to, $canFin, $canAudit));

        return response()->json($payload);
    }

    /**
     * @return array<string, mixed>
     */
    private function buildDashboardPayload(Carbon $from, Carbon $to, bool $includeFinancials, bool $includeAuditDigest): array
    {
        $vehiclesInStock = Vehicle::query()->where('status', 'in_stock')->count();
        $vehiclesSold = Vehicle::query()->where('status', 'sold')->whereBetween('sold_at', [$from, $to])->count();

        if (! $includeFinancials) {
            $today = Carbon::today();

            return [
                'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
                'profit_from_sold_vehicles' => null,
                'expense_total' => null,
                'net_estimate' => null,
                'treasury_total_balance' => null,
                'contacts_receivable_total' => null,
                'contacts_payable_total' => null,
                'vehicles_in_stock' => $vehiclesInStock,
                'vehicles_sold_in_range' => $vehiclesSold,
                'expense_by_category' => [],
                'trend' => $this->sixMonthTrendSalesOnly($to),
                'treasury_preview' => [],
                'receivable_lines' => [],
                'payable_lines' => [],
                'upcoming_dues' => UpcomingDuesBuilder::mask(UpcomingDuesBuilder::build($today)),
                'recent_activities' => $includeAuditDigest ? $this->recentActivities() : [],
                'recent_sales' => $this->recentSalesMasked(),
                'recent_treasury_movements' => [],
            ];
        }

        $vehicleProfit = Vehicle::query()
            ->where('status', 'sold')
            ->whereNotNull('sale_price')
            ->whereBetween('sold_at', [$from, $to])
            ->get()
            ->sum(fn (Vehicle $v) => $v->computedProfit() ?? 0);

        $expenseTotal = (float) Expense::query()->whereBetween('occurred_at', [$from, $to])->sum('amount');

        $treasuryTotal = (float) TreasuryAccount::query()->sum('current_balance');

        $receivables = (float) Contact::query()->where('balance', '>', 0)->sum('balance');
        $payables = (float) Contact::query()->where('balance', '<', 0)->sum('balance');

        $expenseByCategory = $this->expenseByCategory($from, $to);
        $trend = $this->sixMonthTrend($to);
        $treasuryPreview = TreasuryAccount::query()
            ->where('is_active', true)
            ->orderByDesc('current_balance')
            ->limit(5)
            ->get()
            ->map(fn (TreasuryAccount $a) => [
                'name' => $a->name,
                'type' => $a->type,
                'balance' => round((float) $a->current_balance, 2),
            ])
            ->values()
            ->all();

        $receivableLines = Contact::query()
            ->where('balance', '>', 0)
            ->orderByDesc('balance')
            ->limit(5)
            ->get(['name', 'balance'])
            ->map(fn (Contact $c) => [
                'name' => $c->name,
                'balance' => round((float) $c->balance, 2),
            ])
            ->values()
            ->all();

        $payableLines = Contact::query()
            ->where('balance', '<', 0)
            ->orderBy('balance')
            ->limit(5)
            ->get(['name', 'balance'])
            ->map(fn (Contact $c) => [
                'name' => $c->name,
                'balance' => round(abs((float) $c->balance), 2),
            ])
            ->values()
            ->all();

        $today = Carbon::today();

        return [
            'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'profit_from_sold_vehicles' => round($vehicleProfit, 2),
            'expense_total' => round($expenseTotal, 2),
            'net_estimate' => round($vehicleProfit - $expenseTotal, 2),
            'treasury_total_balance' => round($treasuryTotal, 2),
            'contacts_receivable_total' => round($receivables, 2),
            'contacts_payable_total' => round(abs($payables), 2),
            'vehicles_in_stock' => $vehiclesInStock,
            'vehicles_sold_in_range' => $vehiclesSold,
            'expense_by_category' => $expenseByCategory,
            'trend' => $trend,
            'treasury_preview' => $treasuryPreview,
            'receivable_lines' => $receivableLines,
            'payable_lines' => $payableLines,
            'upcoming_dues' => UpcomingDuesBuilder::build($today),
            'recent_activities' => $includeAuditDigest ? $this->recentActivities() : [],
            'recent_sales' => $this->recentSales(),
            'recent_treasury_movements' => $this->recentTreasuryMovements(),
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function recentSalesMasked(): array
    {
        return Vehicle::query()
            ->where('status', 'sold')
            ->whereNotNull('sold_at')
            ->orderByDesc('sold_at')
            ->limit(5)
            ->get(['id', 'plate', 'sale_price', 'sold_at'])
            ->map(fn (Vehicle $v) => [
                'id' => $v->id,
                'plate' => $v->plate,
                'sale_price' => null,
                'sold_at' => $v->sold_at?->toIso8601String(),
            ])
            ->all();
    }

    /**
     * @return list<array{month: string, label: string, net: ?float, expenses: ?float, sold_count: int}>
     */
    private function sixMonthTrendSalesOnly(Carbon $rangeEnd): array
    {
        $trShort = ['', 'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
        $anchor = $rangeEnd->copy()->startOfMonth();
        $series = [];

        for ($i = 5; $i >= 0; $i--) {
            $start = $anchor->copy()->subMonths($i)->startOfMonth();
            $end = $anchor->copy()->subMonths($i)->endOfMonth();
            $m = (int) $start->format('n');

            $sold = Vehicle::query()->where('status', 'sold')->whereBetween('sold_at', [$start, $end])->count();

            $series[] = [
                'month' => $start->format('Y-m'),
                'label' => $trShort[$m].' '.$start->format('y'),
                'net' => null,
                'expenses' => null,
                'sold_count' => $sold,
            ];
        }

        return $series;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function recentActivities(): array
    {
        return AuditLog::query()
            ->where('tenant_id', TenantContext::id())
            ->with('user:id,name')
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'label' => AuditActionDictionary::label($log->action),
                'created_at' => $log->created_at?->toIso8601String(),
                'user_name' => $log->user?->name,
            ])
            ->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function recentSales(): array
    {
        return Vehicle::query()
            ->where('status', 'sold')
            ->whereNotNull('sold_at')
            ->orderByDesc('sold_at')
            ->limit(5)
            ->get(['id', 'plate', 'sale_price', 'sold_at'])
            ->map(fn (Vehicle $v) => [
                'id' => $v->id,
                'plate' => $v->plate,
                'sale_price' => round((float) $v->sale_price, 2),
                'sold_at' => $v->sold_at?->toIso8601String(),
            ])
            ->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function recentTreasuryMovements(): array
    {
        return TreasuryMovement::query()
            ->with(['account:id,name'])
            ->orderByDesc('occurred_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(fn (TreasuryMovement $m) => [
                'id' => $m->id,
                'occurred_at' => $m->occurred_at->toIso8601String(),
                'direction' => $m->direction,
                'amount' => round((float) $m->amount, 2),
                'description' => $m->description,
                'account_name' => $m->account?->name,
            ])
            ->all();
    }

    /**
     * @return list<array{name: string, total: float}>
     */
    private function expenseByCategory(Carbon $from, Carbon $to): array
    {
        $rows = Expense::query()
            ->whereBetween('occurred_at', [$from, $to])
            ->selectRaw('expense_category_id, SUM(amount) as total')
            ->groupBy('expense_category_id')
            ->get();

        if ($rows->isEmpty()) {
            return [];
        }

        $ids = $rows->pluck('expense_category_id')->filter()->unique()->values();
        $names = $ids->isEmpty()
            ? collect()
            : ExpenseCategory::query()->whereIn('id', $ids)->pluck('name', 'id');

        return $rows
            ->map(function ($r) use ($names) {
                $name = 'Kategorisiz';
                if ($r->expense_category_id !== null) {
                    $name = $names[$r->expense_category_id] ?? 'Diğer';
                }

                return [
                    'name' => $name,
                    'total' => round((float) $r->total, 2),
                ];
            })
            ->sortByDesc('total')
            ->values()
            ->take(8)
            ->all();
    }

    /**
     * Son 6 ay (seçilen dönemin ayı dahil, geriye doğru).
     *
     * @return list<array{month: string, label: string, net: float, expenses: float, sold_count: int}>
     */
    private function sixMonthTrend(Carbon $rangeEnd): array
    {
        $trShort = ['', 'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
        $anchor = $rangeEnd->copy()->startOfMonth();
        $series = [];

        for ($i = 5; $i >= 0; $i--) {
            $start = $anchor->copy()->subMonths($i)->startOfMonth();
            $end = $anchor->copy()->subMonths($i)->endOfMonth();
            $m = (int) $start->format('n');

            $profit = Vehicle::query()
                ->where('status', 'sold')
                ->whereNotNull('sale_price')
                ->whereBetween('sold_at', [$start, $end])
                ->get()
                ->sum(fn (Vehicle $v) => $v->computedProfit() ?? 0);

            $exp = (float) Expense::query()->whereBetween('occurred_at', [$start, $end])->sum('amount');
            $sold = Vehicle::query()->where('status', 'sold')->whereBetween('sold_at', [$start, $end])->count();

            $series[] = [
                'month' => $start->format('Y-m'),
                'label' => $trShort[$m].' '.$start->format('y'),
                'net' => round((float) $profit - $exp, 2),
                'expenses' => round($exp, 2),
                'sold_count' => $sold,
            ];
        }

        return $series;
    }
}
