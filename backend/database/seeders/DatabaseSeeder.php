<?php

namespace Database\Seeders;

use App\Models\Plan;
use App\Models\User;
use App\Services\RbacBootstrapper;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        RbacBootstrapper::syncGlobalPermissions();

        Plan::query()->firstOrCreate(
            ['slug' => 'standard'],
            [
                'name' => 'Standard',
                'price_monthly' => 0,
                'trial_days' => 14,
                'max_users' => 10,
                'is_active' => true,
            ],
        );

        $superEmail = (string) (env('SUPER_ADMIN_EMAIL') ?: 'admin@admin');
        User::query()->updateOrCreate(
            ['email' => $superEmail],
            [
                'name' => (string) (env('SUPER_ADMIN_NAME') ?: 'Admin'),
                'password' => Hash::make((string) (env('SUPER_ADMIN_PASSWORD') ?: 'Admin123')),
                'is_super_admin' => true,
            ],
        );

        if (filter_var(env('SEED_HARMANSAH_DEMO', true), FILTER_VALIDATE_BOOLEAN)) {
            $this->call(HarmansahDemoSeeder::class);
        }
    }
}
