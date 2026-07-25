<?php

use App\Models\Tenant;
use App\Services\RbacBootstrapper;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('permissions') || ! Schema::hasTable('tenants')) {
            return;
        }

        RbacBootstrapper::syncGlobalPermissions();

        Tenant::query()->pluck('id')->each(function (int $tenantId): void {
            RbacBootstrapper::ensureRolesForTenant($tenantId);
        });
    }

    public function down(): void
    {
        // No-op: permission rows are additive and safe to leave.
    }
};
