<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\TenantScoped;
use App\Models\TreasuryAccount;
use App\Models\TreasuryMovement;
use App\Models\TreasuryTransfer;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TreasuryAccountController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(TreasuryAccount::query()->orderBy('type')->orderBy('name')->get());
    }

    public function show(TreasuryAccount $treasuryAccount): JsonResponse
    {
        return response()->json($treasuryAccount->load(['movements' => fn ($q) => $q->orderByDesc('occurred_at')->limit(50)]));
    }

    public function update(Request $request, TreasuryAccount $treasuryAccount): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'iban' => ['nullable', 'string', 'max:64'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $treasuryAccount->update($data);
        AuditLogger::log('treasury.account_updated', $treasuryAccount, $data);

        return response()->json($treasuryAccount->fresh());
    }

    public function destroy(TreasuryAccount $treasuryAccount): JsonResponse
    {
        AuditLogger::log('treasury.account_deleted', $treasuryAccount);
        $treasuryAccount->delete();

        return response()->json(null, 204);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type' => ['required', 'in:cash,bank,credit_card,savings'],
            'name' => ['required', 'string', 'max:255'],
            'iban' => ['nullable', 'string', 'max:64'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'opening_balance' => ['nullable', 'numeric'],
        ]);

        $opening = (float) ($data['opening_balance'] ?? 0);
        unset($data['opening_balance']);

        $account = TreasuryAccount::query()->create([
            ...$data,
            'current_balance' => 0,
        ]);

        if ($opening !== 0.0) {
            $account->movements()->create([
                'tenant_id' => $account->tenant_id,
                'occurred_at' => now(),
                'direction' => $opening >= 0 ? 'in' : 'out',
                'amount' => abs($opening),
                'description' => 'Opening balance',
            ]);
            $account->increment('current_balance', $opening);
        }

        AuditLogger::log('treasury.account_created', $account);

        return response()->json($account->fresh(), 201);
    }

    public function movement(Request $request, TreasuryAccount $treasuryAccount): JsonResponse
    {
        $data = $request->validate([
            'direction' => ['required', 'in:in,out'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'occurred_at' => ['required', 'date'],
            'description' => ['nullable', 'string'],
        ]);

        DB::transaction(function () use ($treasuryAccount, $data): void {
            $signed = $data['direction'] === 'in' ? (float) $data['amount'] : -1 * (float) $data['amount'];
            $treasuryAccount->movements()->create([
                'tenant_id' => $treasuryAccount->tenant_id,
                'occurred_at' => $data['occurred_at'],
                'direction' => $data['direction'],
                'amount' => $data['amount'],
                'description' => $data['description'] ?? null,
            ]);
            $treasuryAccount->increment('current_balance', $signed);
        });

        AuditLogger::log('treasury.movement', $treasuryAccount, $data);

        return response()->json($treasuryAccount->fresh()->load('movements'));
    }

    public function transfer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from_account_id' => ['required', TenantScoped::exists('treasury_accounts')],
            'to_account_id' => ['required', TenantScoped::exists('treasury_accounts'), 'different:from_account_id'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'occurred_at' => ['required', 'date'],
            'note' => ['nullable', 'string'],
        ]);

        $transfer = DB::transaction(function () use ($data): TreasuryTransfer {
            $from = TreasuryAccount::query()->findOrFail($data['from_account_id']);
            $to = TreasuryAccount::query()->findOrFail($data['to_account_id']);
            $amount = (float) $data['amount'];

            $transfer = TreasuryTransfer::query()->create([
                'from_account_id' => $from->id,
                'to_account_id' => $to->id,
                'amount' => $amount,
                'occurred_at' => $data['occurred_at'],
                'note' => $data['note'] ?? null,
            ]);

            $from->decrement('current_balance', $amount);
            $to->increment('current_balance', $amount);

            TreasuryMovement::query()->create([
                'tenant_id' => $from->tenant_id,
                'treasury_account_id' => $from->id,
                'occurred_at' => $data['occurred_at'],
                'direction' => 'out',
                'amount' => $amount,
                'description' => 'Transfer to '.$to->name,
                'reference_type' => TreasuryTransfer::class,
                'reference_id' => $transfer->id,
            ]);

            TreasuryMovement::query()->create([
                'tenant_id' => $to->tenant_id,
                'treasury_account_id' => $to->id,
                'occurred_at' => $data['occurred_at'],
                'direction' => 'in',
                'amount' => $amount,
                'description' => 'Transfer from '.$from->name,
                'reference_type' => TreasuryTransfer::class,
                'reference_id' => $transfer->id,
            ]);

            return $transfer;
        });

        AuditLogger::log('treasury.transfer', $transfer);

        return response()->json($transfer->load(['fromAccount', 'toAccount']), 201);
    }
}
