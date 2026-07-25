<?php

namespace App\Services;

use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class TenantProvisioningService
{
    /**
     * Mevcut kullanıcıya yeni galeri (tenant) ekler; giriş e-postası aynı kalır.
     */
    public function provisionAdditionalTenantForOwner(User $user, string $tenantName, ?string $ownerDisplayName = null): Tenant
    {
        return DB::transaction(function () use ($user, $tenantName, $ownerDisplayName): Tenant {
            if ($user->is_super_admin) {
                throw new \InvalidArgumentException('Süper yönetici hesabına kiracı galerisi eklenemez.');
            }

            if ($ownerDisplayName !== null && trim($ownerDisplayName) !== '') {
                $user->forceFill(['name' => trim($ownerDisplayName)])->save();
            }

            $tenant = Tenant::query()->create([
                'name' => $tenantName,
                'slug' => Str::slug($tenantName).'-'.Str::lower(Str::random(8)),
                'currency' => 'TRY',
                'locale' => 'tr',
                'trial_ends_at' => now()->addDays(14),
            ]);

            $user->tenants()->attach($tenant->id, ['title' => 'Owner']);

            $plan = $this->standardPlan();

            Subscription::query()->create([
                'tenant_id' => $tenant->id,
                'plan_id' => $plan->id,
                'status' => 'trialing',
                'current_period_start' => now(),
                'current_period_end' => now()->addDays((int) $plan->trial_days),
            ]);

            RbacBootstrapper::ensureRolesForTenant($tenant->id);

            app(PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);
            $user->assignRole(Role::query()->where('name', 'owner')->where('tenant_id', $tenant->id)->firstOrFail());

            return $tenant->fresh()->load('latestSubscription.plan');
        });
    }

    public function registerTenantWithOwner(
        string $tenantName,
        string $ownerName,
        string $email,
        string $password,
    ): User {
        return DB::transaction(function () use ($tenantName, $ownerName, $email, $password): User {
            $tenant = Tenant::query()->create([
                'name' => $tenantName,
                'slug' => Str::slug($tenantName).'-'.Str::lower(Str::random(8)),
                'currency' => 'TRY',
                'locale' => 'tr',
                'trial_ends_at' => now()->addDays(14),
            ]);

            $user = User::query()->create([
                'name' => $ownerName,
                'email' => $email,
                'password' => Hash::make($password),
            ]);

            $user->tenants()->attach($tenant->id, ['title' => 'Owner']);

            $plan = $this->standardPlan();

            Subscription::query()->create([
                'tenant_id' => $tenant->id,
                'plan_id' => $plan->id,
                'status' => 'trialing',
                'current_period_start' => now(),
                'current_period_end' => now()->addDays((int) $plan->trial_days),
            ]);

            RbacBootstrapper::ensureRolesForTenant($tenant->id);

            app(PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);
            $user->assignRole(Role::query()->where('name', 'owner')->where('tenant_id', $tenant->id)->firstOrFail());

            return $user->fresh();
        });
    }

    private function standardPlan(): Plan
    {
        $monthly = (float) config('galeri.standard_plan_price_monthly', 1000);

        return Plan::query()->firstOrCreate(
            ['slug' => 'standard'],
            [
                'name' => 'Standard',
                'price_monthly' => $monthly,
                'trial_days' => 14,
                'max_users' => 10,
                'is_active' => true,
            ],
        );
    }
}
