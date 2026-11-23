<?php

namespace Database\Seeders;

use App\Models\Plan;
use App\Models\User;
use App\Services\RbacBootstrapper;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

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

        $this->seedSuperAdmin();

        // Demo veri: varsayılan kapalı. Production'da asla çalıştırılmaz.
        if (filter_var(env('SEED_HARMANSAH_DEMO', false), FILTER_VALIDATE_BOOLEAN)) {
            $this->call(HarmansahDemoSeeder::class);
        }
    }

    private function seedSuperAdmin(): void
    {
        $isProduction = app()->environment('production');
        $email = (string) env('SUPER_ADMIN_EMAIL', '');
        $password = (string) env('SUPER_ADMIN_PASSWORD', '');
        $name = (string) (env('SUPER_ADMIN_NAME') ?: 'Admin');

        if ($isProduction) {
            if ($email === '' || $password === '') {
                throw new RuntimeException(
                    'Production ortamında SUPER_ADMIN_EMAIL ve SUPER_ADMIN_PASSWORD zorunludur. '.
                    'Varsayılan admin@admin / Admin123 kurulmaz.',
                );
            }
            if (strlen($password) < 12) {
                throw new RuntimeException(
                    'Production SUPER_ADMIN_PASSWORD en az 12 karakter olmalıdır.',
                );
            }
            if (in_array(strtolower($email), ['admin@admin', 'admin@admin.com'], true)) {
                throw new RuntimeException(
                    'Production ortamında varsayılan süper admin e-postası (admin@admin) kullanılamaz.',
                );
            }
        } else {
            $email = $email !== '' ? $email : 'admin@admin';
            $password = $password !== '' ? $password : 'Admin123';
        }

        User::query()->updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
                'is_super_admin' => true,
            ],
        );
    }
}
