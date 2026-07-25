<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $amount = round((float) env('STANDARD_PLAN_PRICE_MONTHLY', 1000), 2);

        $updated = DB::table('plans')
            ->where('slug', 'standard')
            ->update(['price_monthly' => $amount, 'updated_at' => now()]);

        if ($updated === 0 && ! DB::table('plans')->where('slug', 'standard')->exists()) {
            DB::table('plans')->insert([
                'name' => 'Standard',
                'slug' => 'standard',
                'price_monthly' => $amount,
                'trial_days' => 14,
                'max_users' => 10,
                'features' => null,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        // Fiyatı geri almak iş kuralına bağlı; no-op
    }
};
