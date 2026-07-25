<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Spatie\Permission\PermissionRegistrar;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $tenantId = (int) $request->header('X-Tenant-Id', 0);
        if ($tenantId < 1) {
            return response()->json(['message' => 'X-Tenant-Id header is required.'], 422);
        }

        $tenant = Tenant::query()->find($tenantId);
        if (! $tenant) {
            return response()->json(['message' => 'Tenant not found.'], 404);
        }

        if ($tenant->suspended_at && ! $user->is_super_admin) {
            return response()->json(['message' => 'Tenant is suspended.'], 403);
        }

        if (! $user->is_super_admin && ! $user->tenants()->whereKey($tenant->id)->exists()) {
            return response()->json(['message' => 'Forbidden for this tenant.'], 403);
        }

        if (! $user->is_super_admin) {
            $subscription = $tenant->subscriptions()->latest('id')->first();
            if ($subscription && ! in_array($subscription->status, ['trialing', 'active'], true)) {
                return response()->json(['message' => 'Subscription is not active.'], 402);
            }
        }

        TenantContext::set($tenant);
        app(PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);

        return $next($request);
    }
}
