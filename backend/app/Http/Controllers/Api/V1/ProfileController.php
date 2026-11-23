<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\AccountDeletionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function show(Request $request, AccountDeletionService $deletion): JsonResponse
    {
        $user = $request->user();
        $user->load('tenants');

        return response()->json([
            'user' => $user,
            'tenants' => $user->tenants,
            'terms' => $user->termsStatus(),
            // Hesap silme ekranı: tek sahibi olunan galeriler silinecek (uyarı için).
            'owned_tenants_to_delete' => $deletion->tenantsToBeDeleted($user)
                ->map(fn ($t): array => ['id' => $t->id, 'name' => $t->name])->values()->all(),
        ]);
    }
}
