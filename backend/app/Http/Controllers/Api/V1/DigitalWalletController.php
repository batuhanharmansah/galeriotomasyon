<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\DigitalWallet;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DigitalWalletController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => DigitalWallet::query()->orderBy('title')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_holder' => ['nullable', 'string', 'max:255'],
            'iban' => ['nullable', 'string', 'max:34'],
        ]);

        $wallet = DigitalWallet::query()->create($data);
        AuditLogger::log('digital_wallet.created', $wallet);

        return response()->json($wallet, 201);
    }

    public function update(Request $request, DigitalWallet $digitalWallet): JsonResponse
    {
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_holder' => ['nullable', 'string', 'max:255'],
            'iban' => ['nullable', 'string', 'max:34'],
        ]);

        $digitalWallet->update($data);
        AuditLogger::log('digital_wallet.updated', $digitalWallet, $data);

        return response()->json($digitalWallet->fresh());
    }

    public function destroy(DigitalWallet $digitalWallet): JsonResponse
    {
        AuditLogger::log('digital_wallet.deleted', $digitalWallet);
        $digitalWallet->delete();

        return response()->json(null, 204);
    }
}
