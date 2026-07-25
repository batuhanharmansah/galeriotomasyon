<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ExpoPushToken;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExpoPushTokenController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'max:512'],
            'device_id' => ['nullable', 'string', 'max:128'],
            'tenant_id' => ['nullable', 'integer', 'exists:tenants,id'],
        ]);

        $tenantId = $data['tenant_id'] ?? null;
        if ($tenantId && ! $request->user()->tenants()->whereKey($tenantId)->exists() && ! $request->user()->is_super_admin) {
            return response()->json(['message' => 'Invalid tenant for token.'], 422);
        }

        ExpoPushToken::query()->updateOrCreate(
            ['token' => $data['token']],
            [
                'user_id' => $request->user()->id,
                'tenant_id' => $tenantId,
                'device_id' => $data['device_id'] ?? null,
            ],
        );

        return response()->json(['message' => 'Token saved.'], 201);
    }
}
