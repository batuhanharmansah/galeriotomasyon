<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class LoginController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        $token = $user->createToken('mobile')->plainTextToken;

        $user->loadMissing('tenants');
        foreach ($user->tenants->sortBy('id')->values() as $tenant) {
            AuditLogger::log('auth.login', $user, ['email' => $user->email], (int) $tenant->id, $user->id);
        }

        return response()->json([
            'token' => $token,
            'user' => $user,
            'tenants' => $user->tenants,
            'terms' => $user->termsStatus(),
        ]);
    }
}
