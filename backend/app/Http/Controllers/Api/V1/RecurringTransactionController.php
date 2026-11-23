<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\TenantScoped;
use App\Models\RecurringTransaction;
use App\Services\AuditLogger;
use App\Services\RecurringTransactionRunner;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RecurringTransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = RecurringTransaction::query()->with('treasuryAccount:id,name')->orderBy('next_run_at');

        if ($request->boolean('upcoming')) {
            $q->where('is_active', true)->where('next_run_at', '>', now());
        }

        return response()->json(['data' => $q->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'treasury_account_id' => ['required', 'integer', TenantScoped::exists('treasury_accounts')],
            'name' => ['required', 'string', 'max:255'],
            'direction' => ['required', Rule::in(['in', 'out'])],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'frequency' => ['required', Rule::in(RecurringTransaction::FREQUENCIES)],
            'day_of_month' => ['nullable', 'integer', 'min:1', 'max:28'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'description' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
        ]);

        $data['next_run_at'] = Carbon::parse($data['start_date'])->startOfDay();
        $data['is_active'] = true;

        $rt = RecurringTransaction::query()->create($data);
        AuditLogger::log('recurring_transaction.created', $rt);

        return response()->json($rt->load('treasuryAccount:id,name'), 201);
    }

    public function update(Request $request, RecurringTransaction $recurringTransaction): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'amount' => ['sometimes', 'numeric', 'min:0.01'],
            'end_date' => ['nullable', 'date'],
            'description' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $recurringTransaction->update($data);
        AuditLogger::log('recurring_transaction.updated', $recurringTransaction, $data);

        return response()->json($recurringTransaction->fresh()->load('treasuryAccount:id,name'));
    }

    public function destroy(RecurringTransaction $recurringTransaction): JsonResponse
    {
        AuditLogger::log('recurring_transaction.deleted', $recurringTransaction);
        $recurringTransaction->delete();

        return response()->json(null, 204);
    }

    /** Test/manuel tetikleme — vadesi gelenleri hemen üretir. */
    public function runDue(): JsonResponse
    {
        $count = RecurringTransactionRunner::runDue();

        return response()->json(['generated' => $count]);
    }
}
