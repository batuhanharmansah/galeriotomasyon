<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use App\Models\Expense;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BudgetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $budgets = Budget::query()->with('category:id,name')->orderByDesc('start_date')->get();

        $data = $budgets->map(function (Budget $b) use ($canFin) {
            $spent = null;
            if ($canFin && $b->type === 'expense' && $b->expense_category_id) {
                $end = $b->end_date ?? now();
                $spent = round((float) Expense::query()
                    ->where('expense_category_id', $b->expense_category_id)
                    ->whereBetween('occurred_at', [$b->start_date, $end])
                    ->sum('amount'), 2);
            }

            $row = $b->toArray();
            $row['spent'] = $spent;
            if (! $canFin) {
                $row['amount'] = null;
            }

            return $row;
        });

        return response()->json(['data' => $data]);
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'type' => ['required', Rule::in(['income', 'expense'])],
            'expense_category_id' => ['nullable', 'integer', 'exists:expense_categories,id'],
            'amount' => $canFin ? ['required', 'numeric', 'min:0.01'] : ['prohibited'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);

        $budget = Budget::query()->create($data);
        AuditLogger::log('budget.created', $budget);

        return response()->json($budget->load('category:id,name'), 201);
    }

    public function update(Request $request, Budget $budget): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'expense_category_id' => ['nullable', 'integer', 'exists:expense_categories,id'],
            'amount' => $canFin ? ['sometimes', 'numeric', 'min:0.01'] : ['prohibited'],
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['nullable', 'date'],
        ]);

        $budget->update($data);
        AuditLogger::log('budget.updated', $budget, $data);

        return response()->json($budget->fresh()->load('category:id,name'));
    }

    public function destroy(Budget $budget): JsonResponse
    {
        AuditLogger::log('budget.deleted', $budget);
        $budget->delete();

        return response()->json(null, 204);
    }
}
