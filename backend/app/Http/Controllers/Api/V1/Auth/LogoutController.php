<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LogoutController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $tenantHeader = (int) $request->header('X-Tenant-Id', 0);
        if ($user) {
            AuditLogger::log('auth.logout', $user, [], $tenantHeader > 0 ? $tenantHeader : null);
        }
        $user?->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out.']);
    }
}
