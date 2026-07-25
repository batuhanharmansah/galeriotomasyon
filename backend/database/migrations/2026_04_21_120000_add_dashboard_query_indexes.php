<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->index(['tenant_id', 'sold_at'], 'vehicles_tenant_sold_at_idx');
        });

        Schema::table('audit_logs', function (Blueprint $table) {
            $table->index(['tenant_id', 'created_at'], 'audit_logs_tenant_created_idx');
        });

        Schema::table('contacts', function (Blueprint $table) {
            $table->index(['tenant_id', 'balance'], 'contacts_tenant_balance_idx');
        });
    }

    public function down(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->dropIndex('vehicles_tenant_sold_at_idx');
        });

        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropIndex('audit_logs_tenant_created_idx');
        });

        Schema::table('contacts', function (Blueprint $table) {
            $table->dropIndex('contacts_tenant_balance_idx');
        });
    }
};
