<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->string('traffic_insurance_company')->nullable();
            $table->string('traffic_insurance_policy_no')->nullable();
            $table->date('traffic_insurance_starts_on')->nullable();
            $table->date('traffic_insurance_ends_on')->nullable();

            $table->string('casco_company')->nullable();
            $table->string('casco_policy_no')->nullable();
            $table->date('casco_starts_on')->nullable();
            $table->date('casco_ends_on')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->dropColumn([
                'traffic_insurance_company',
                'traffic_insurance_policy_no',
                'traffic_insurance_starts_on',
                'traffic_insurance_ends_on',
                'casco_company',
                'casco_policy_no',
                'casco_starts_on',
                'casco_ends_on',
            ]);
        });
    }
};
