<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\RbacBootstrapper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Spatie\Permission\PermissionRegistrar;

class TenantMemberController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenant = app('current_tenant');
        abort_if(! $tenant, 403);

        app(PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);

        $members = $tenant->users()
            ->orderBy('name')
            ->get()
            ->map(function (User $user): array {
                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'pivot_title' => $user->pivot->title ?? null,
                    'roles' => $user->getRoleNames()->values()->all(),
                    'direct_permissions' => $user->getDirectPermissions()->pluck('name')->values()->all(),
                ];
            });

        return response()->json([
            'members' => $members,
            'grantable_permissions' => RbacBootstrapper::PERMISSIONS,
        ]);
    }

    public function updateDirectPermissions(Request $request, User $user): JsonResponse
    {
        $tenant = app('current_tenant');
        abort_if(! $tenant, 403);

        abort_unless($user->tenants()->whereKey($tenant->id)->exists(), 404);

        app(PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);

        if ($user->hasRole('owner')) {
            return response()->json([
                'message' => 'Sahip (owner) rolündeki kullanıcıların yetkileri rol üzerinden tanımlıdır; buradan değiştirilemez.',
            ], 422);
        }

        $data = $request->validate([
            'direct_permissions' => ['required', 'array'],
            'direct_permissions.*' => ['string', 'max:128', Rule::in(RbacBootstrapper::PERMISSIONS)],
        ]);

        $filtered = collect($data['direct_permissions'])->unique()->values()->all();

        DB::transaction(function () use ($user, $filtered): void {
            $user->syncPermissions($filtered);
        });

        AuditLogger::log('tenant.member_permissions_updated', $user, ['direct_permissions' => $filtered]);

        return response()->json([
            'user' => [
                'id' => $user->id,
                'direct_permissions' => $user->getDirectPermissions()->pluck('name')->values()->all(),
            ],
        ]);
    }
}
