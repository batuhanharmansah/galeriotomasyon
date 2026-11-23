<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\TenantScoped;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\TreasuryAccount;
use App\Models\TreasuryMovement;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ExpenseController extends Controller
{
    public function categories(): JsonResponse
    {
        return response()->json(ExpenseCategory::query()->orderBy('name')->get());
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:255']]);
        $cat = ExpenseCategory::query()->create($data);

        return response()->json($cat, 201);
    }

    public function updateCategory(Request $request, ExpenseCategory $expenseCategory): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:255']]);
        $expenseCategory->update($data);

        return response()->json($expenseCategory->fresh());
    }

    public function destroyCategory(ExpenseCategory $expenseCategory): JsonResponse
    {
        $expenseCategory->delete();

        return response()->json(null, 204);
    }

    public function index(Request $request): JsonResponse
    {
        $q = Expense::query()->with(['vehicle', 'category', 'treasuryAccount', 'contact:id,name'])->orderByDesc('occurred_at')->orderByDesc('id');
        if ($request->filled('vehicle_id')) {
            $q->where('vehicle_id', $request->integer('vehicle_id'));
        }
        if ($request->filled('category_id')) {
            $q->where('expense_category_id', $request->integer('category_id'));
        }
        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $q->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('description'), [$like])
                    ->orWhereHas('category', fn ($c) => $c->whereRaw(Pagination::likeSql('name'), [$like]))
                    ->orWhereHas('vehicle', fn ($v) => $v->whereRaw(Pagination::likeSql('plate'), [$like]));
            });
        }

        $canFin = FinancialVisibility::allowed($request);

        return response()->json($q->paginate(Pagination::perPage($request))->through(function (Expense $expense) use ($canFin) {
            self::maskExpenseRelations($expense, $canFin);

            return $expense;
        }));
    }

    public function show(Request $request, Expense $expense): JsonResponse
    {
        $expense->load(['vehicle', 'category', 'treasuryAccount', 'contact']);
        self::maskExpenseRelations($expense, FinancialVisibility::allowed($request));

        return response()->json($expense);
    }

    private static function maskExpenseRelations(Expense $expense, bool $canFin): void
    {
        if ($canFin) {
            return;
        }
        $expense->setAttribute('amount', null);
        $expense->vehicle?->setAttribute('purchase_price', null);
        $expense->vehicle?->setAttribute('sale_price', null);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'vehicle_id' => ['nullable', TenantScoped::exists('vehicles')],
            'expense_category_id' => ['nullable', TenantScoped::exists('expense_categories')],
            'treasury_account_id' => ['nullable', TenantScoped::exists('treasury_accounts')],
            'contact_id' => ['nullable', TenantScoped::exists('contacts')],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'occurred_at' => ['required', 'date'],
            'description' => ['nullable', 'string'],
        ]);

        $expense = DB::transaction(function () use ($data) {
            $expense = Expense::query()->create($data);
            self::syncTreasuryMovement($expense);

            return $expense;
        });
        AuditLogger::log('expense.created', $expense);

        $expense->load(['vehicle', 'category']);
        self::maskExpenseRelations($expense, FinancialVisibility::allowed($request));

        return response()->json($expense, 201);
    }

    public function update(Request $request, Expense $expense): JsonResponse
    {
        $data = $request->validate([
            'vehicle_id' => ['nullable', TenantScoped::exists('vehicles')],
            'expense_category_id' => ['nullable', TenantScoped::exists('expense_categories')],
            'treasury_account_id' => ['nullable', TenantScoped::exists('treasury_accounts')],
            'contact_id' => ['nullable', TenantScoped::exists('contacts')],
            'amount' => ['sometimes', 'numeric', 'min:0.01'],
            'occurred_at' => ['sometimes', 'date'],
            'description' => ['nullable', 'string'],
        ]);

        $fresh = DB::transaction(function () use ($expense, $data) {
            $expense->update($data);
            self::syncTreasuryMovement($expense->fresh());

            return $expense->fresh();
        });
        AuditLogger::log('expense.updated', $expense, $data);

        $fresh->load(['vehicle', 'category']);
        self::maskExpenseRelations($fresh, FinancialVisibility::allowed($request));

        return response()->json($fresh);
    }

    public function destroy(Expense $expense): JsonResponse
    {
        DB::transaction(function () use ($expense) {
            self::reverseTreasuryMovement($expense);
            $expense->delete();
        });
        AuditLogger::log('expense.deleted', $expense);

        return response()->json(null, 204);
    }

    /**
     * Reverses (deletes) the treasury movement previously created for this
     * expense, restoring the linked account's balance if one exists.
     */
    private static function reverseTreasuryMovement(Expense $expense): void
    {
        $movement = TreasuryMovement::query()
            ->where('reference_type', Expense::class)
            ->where('reference_id', $expense->id)
            ->first();

        if (! $movement) {
            return;
        }

        TreasuryAccount::query()->whereKey($movement->treasury_account_id)
            ->increment('current_balance', $movement->amount);
        $movement->delete();
    }

    /**
     * Keeps the linked treasury account's balance and movement history in
     * sync with the expense's current treasury_account_id/amount/date.
     */
    private static function syncTreasuryMovement(Expense $expense): void
    {
        self::reverseTreasuryMovement($expense);

        if (! $expense->treasury_account_id) {
            return;
        }

        $account = TreasuryAccount::query()->find($expense->treasury_account_id);
        if (! $account) {
            return;
        }

        $account->movements()->create([
            'tenant_id' => $account->tenant_id,
            'occurred_at' => $expense->occurred_at,
            'direction' => 'out',
            'amount' => $expense->amount,
            'description' => $expense->description ?: 'Expense',
            'reference_type' => Expense::class,
            'reference_id' => $expense->id,
        ]);
        $account->decrement('current_balance', $expense->amount);
    }
}
