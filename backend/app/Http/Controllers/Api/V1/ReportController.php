<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\Vehicle;
use App\Services\FinancialPeriodReportBuilder;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReportController extends Controller
{
    public function monthlyProfitPdf(Request $request): Response
    {
        $this->authorize('reports.export');

        $month = $request->date('month') ?? now()->startOfMonth();
        $from = (clone $month)->startOfMonth();
        $to = (clone $month)->endOfMonth();

        $vehicles = Vehicle::query()
            ->where('status', 'sold')
            ->whereNotNull('sale_price')
            ->whereBetween('sold_at', [$from, $to])
            ->withSum('expenses as expense_sum', 'amount')
            ->get();

        $rows = $vehicles->map(function (Vehicle $v) {
            $exp = (float) ($v->expense_sum ?? 0);

            return [
                'plate' => $v->plate,
                'purchase' => (float) $v->purchase_price,
                'sale' => (float) $v->sale_price,
                'expenses' => $exp,
                'profit' => (float) $v->sale_price - (float) $v->purchase_price - $exp,
            ];
        });

        $expenseTotal = (float) Expense::query()->whereBetween('occurred_at', [$from, $to])->sum('amount');

        $pdf = Pdf::loadView('reports.monthly_profit', [
            'from' => $from,
            'to' => $to,
            'rows' => $rows,
            'expense_total' => $expenseTotal,
            'vehicle_profit_total' => $rows->sum('profit'),
        ]);

        return $pdf->download('kar-zarar-'.$from->format('Y-m').'.pdf');
    }

    public function monthlyProfitExcel(Request $request): BinaryFileResponse
    {
        $this->authorize('reports.export');

        $month = $request->date('month') ?? now()->startOfMonth();
        $from = (clone $month)->startOfMonth();
        $to = (clone $month)->endOfMonth();

        $vehicles = Vehicle::query()
            ->where('status', 'sold')
            ->whereNotNull('sale_price')
            ->whereBetween('sold_at', [$from, $to])
            ->withSum('expenses as expense_sum', 'amount')
            ->get();

        $export = new class($vehicles) implements FromArray
        {
            public function __construct(private $vehicles) {}

            public function array(): array
            {
                $header = [['Plaka', 'Alış', 'Satış', 'Masraf', 'Kâr']];
                $body = $this->vehicles->map(function (Vehicle $v) {
                    $exp = (float) ($v->expense_sum ?? 0);
                    $profit = (float) $v->sale_price - (float) $v->purchase_price - $exp;

                    return [$v->plate, (float) $v->purchase_price, (float) $v->sale_price, $exp, $profit];
                })->toArray();

                return array_merge($header, $body);
            }
        };

        return Excel::download($export, 'kar-zarar-'.$from->format('Y-m').'.xlsx');
    }

    public function financialPeriod(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['sometimes', 'in:week,month,year,custom'],
            'anchor' => ['nullable', 'date'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:500'],
        ]);

        $period = $validated['period'] ?? $request->string('period', 'custom')->toString();
        $anchor = isset($validated['anchor']) ? Carbon::parse($validated['anchor']) : $request->date('anchor');
        $from = isset($validated['from']) ? Carbon::parse($validated['from']) : $request->date('from');
        $to = isset($validated['to']) ? Carbon::parse($validated['to']) : $request->date('to');
        $limit = (int) ($validated['limit'] ?? $request->query('limit', 100));

        [$from, $to] = FinancialPeriodReportBuilder::resolveRange($period, $anchor, $from, $to);
        $data = FinancialPeriodReportBuilder::build($from, $to, $limit);

        $periodLabel = match ($period) {
            'week' => 'Haftalık',
            'month' => 'Aylık',
            'year' => 'Yıllık',
            default => 'Özel aralık',
        };

        return response()->json(array_merge([
            'period' => $period,
            'period_label' => $periodLabel,
        ], $data));
    }

    public function financialPeriodPdf(Request $request): Response
    {
        $this->authorize('reports.export');

        $validated = $request->validate([
            'period' => ['sometimes', 'in:week,month,year,custom'],
            'anchor' => ['nullable', 'date'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:500'],
        ]);

        $period = $validated['period'] ?? $request->string('period', 'custom')->toString();
        $anchor = isset($validated['anchor']) ? Carbon::parse($validated['anchor']) : $request->date('anchor');
        $from = isset($validated['from']) ? Carbon::parse($validated['from']) : $request->date('from');
        $to = isset($validated['to']) ? Carbon::parse($validated['to']) : $request->date('to');
        $limit = (int) ($validated['limit'] ?? $request->query('limit', 200));

        [$from, $to] = FinancialPeriodReportBuilder::resolveRange($period, $anchor, $from, $to);
        $data = FinancialPeriodReportBuilder::build($from, $to, $limit);

        $periodLabel = match ($period) {
            'week' => 'Haftalık',
            'month' => 'Aylık',
            'year' => 'Yıllık',
            default => 'Özel aralık',
        };

        $pdf = Pdf::loadView('reports.financial_period', [
            'from' => $from,
            'to' => $to,
            'data' => $data,
            'period_label' => $periodLabel,
        ]);

        return $pdf->download('finans-ozet-'.$from->format('Y-m-d').'_'.$to->format('Y-m-d').'.pdf');
    }
}
