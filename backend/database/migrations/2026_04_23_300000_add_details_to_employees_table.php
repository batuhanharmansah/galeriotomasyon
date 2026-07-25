<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->string('tc_no', 11)->nullable()->after('name');
            $table->string('title')->nullable()->after('tc_no');
            $table->string('department')->nullable()->after('title');
            $table->string('bank_name')->nullable()->after('salary_amount');
            $table->string('iban', 34)->nullable()->after('bank_name');
            $table->unsignedTinyInteger('payment_cycle')->default(1)->after('iban');
            $table->string('payment_period')->default('month')->after('payment_cycle');
            $table->decimal('opening_balance', 14, 2)->default(0)->after('payment_period');
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->dropColumn(['tc_no', 'title', 'department', 'bank_name', 'iban', 'payment_cycle', 'payment_period', 'opening_balance']);
        });
    }
};
