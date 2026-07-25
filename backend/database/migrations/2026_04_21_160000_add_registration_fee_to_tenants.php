<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->timestamp('registration_fee_paid_at')->nullable()->after('trial_ends_at');
            $table->decimal('registration_fee_amount', 12, 2)->nullable()->after('registration_fee_paid_at');
            $table->text('registration_fee_note')->nullable()->after('registration_fee_amount');
        });
    }

    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn([
                'registration_fee_paid_at',
                'registration_fee_amount',
                'registration_fee_note',
            ]);
        });
    }
};
