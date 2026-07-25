<?php

namespace App\Services;

use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RbacBootstrapper
{
    /** @var list<string> */
    public const PERMISSIONS = [
        'dashboard.view',
        'financials.view',
        'vehicles.view',
        'vehicles.manage',
        'vehicle_sales.view',
        'vehicle_sales.manage',
        'contacts.view',
        'contacts.manage',
        'treasury.view',
        'treasury.manage',
        'expenses.view',
        'expenses.manage',
        'instruments.view',
        'instruments.manage',
        'loans.view',
        'loans.manage',
        'employees.view',
        'employees.manage',
        'reports.view',
        'reports.export',
        'audit_logs.view',
        'analytics.view',
        'users.manage',
        'partners.view',
        'partners.manage',
        'fixed_assets.view',
        'fixed_assets.manage',
        'products.view',
        'products.manage',
        'quotes.view',
        'quotes.manage',
    ];

    public static function syncGlobalPermissions(): void
    {
        foreach (self::PERMISSIONS as $name) {
            Permission::query()->firstOrCreate(
                ['name' => $name, 'guard_name' => 'web'],
            );
        }
    }

    public static function ensureRolesForTenant(int $tenantId): void
    {
        self::syncGlobalPermissions();

        app(PermissionRegistrar::class)->setPermissionsTeamId($tenantId);

        $owner = Role::query()->firstOrCreate(
            ['name' => 'owner', 'guard_name' => 'web', 'tenant_id' => $tenantId],
        );
        $owner->syncPermissions(Permission::query()->where('guard_name', 'web')->get());

        $staff = Role::query()->firstOrCreate(
            ['name' => 'staff', 'guard_name' => 'web', 'tenant_id' => $tenantId],
        );
        $staff->syncPermissions(
            Permission::query()->whereIn('name', [
                'dashboard.view',
                'vehicles.view',
                'vehicles.manage',
                'vehicle_sales.view',
                'vehicle_sales.manage',
                'contacts.view',
                'contacts.manage',
                'expenses.view',
                'expenses.manage',
                'instruments.view',
                'instruments.manage',
                'loans.view',
                'loans.manage',
                'employees.view',
                'employees.manage',
                'partners.view',
            ])->get(),
        );
    }
}
