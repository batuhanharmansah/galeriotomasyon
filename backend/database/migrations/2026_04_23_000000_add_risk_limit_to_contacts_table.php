<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contacts', function (Blueprint $table) {
            $table->decimal('risk_limit_amount', 14, 2)->nullable()->after('balance');
            $table->string('risk_limit_action')->default('warn')->after('risk_limit_amount');
        });
    }

    public function down(): void
    {
        Schema::table('contacts', function (Blueprint $table) {
            $table->dropColumn(['risk_limit_amount', 'risk_limit_action']);
        });
    }
};
