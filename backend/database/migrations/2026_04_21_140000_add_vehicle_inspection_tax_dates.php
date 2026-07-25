<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->date('inspection_valid_until')->nullable()->after('casco_ends_on');
            $table->date('motor_vehicle_tax_due_on')->nullable()->after('inspection_valid_until');
        });
    }

    public function down(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->dropColumn(['inspection_valid_until', 'motor_vehicle_tax_due_on']);
        });
    }
};
