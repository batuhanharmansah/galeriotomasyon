<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('vehicles', function (Blueprint $table): void {
            if (! Schema::hasColumn('vehicles', 'damage_record')) {
                $table->decimal('damage_record', 14, 2)->nullable()->after('notes');
            }
            if (! Schema::hasColumn('vehicles', 'accident_record')) {
                $table->string('accident_record', 32)->nullable()->after('damage_record');
            }
            if (! Schema::hasColumn('vehicles', 'chassis_status')) {
                $table->string('chassis_status', 32)->nullable()->after('accident_record');
            }
            if (! Schema::hasColumn('vehicles', 'engine_status')) {
                $table->string('engine_status', 32)->nullable()->after('chassis_status');
            }
            if (! Schema::hasColumn('vehicles', 'service_history')) {
                $table->string('service_history', 32)->nullable()->after('engine_status');
            }
            if (! Schema::hasColumn('vehicles', 'key_count')) {
                $table->unsignedSmallInteger('key_count')->nullable()->after('service_history');
            }
            if (! Schema::hasColumn('vehicles', 'body_condition')) {
                $table->json('body_condition')->nullable()->after('key_count');
            }
            if (! Schema::hasColumn('vehicles', 'painted_parts_count')) {
                $table->unsignedSmallInteger('painted_parts_count')->default(0)->after('body_condition');
            }
            if (! Schema::hasColumn('vehicles', 'changed_parts_count')) {
                $table->unsignedSmallInteger('changed_parts_count')->default(0)->after('painted_parts_count');
            }
            if (! Schema::hasColumn('vehicles', 'last_expertise_at')) {
                $table->date('last_expertise_at')->nullable()->after('changed_parts_count');
            }
            if (! Schema::hasColumn('vehicles', 'last_expertise_company')) {
                $table->string('last_expertise_company', 128)->nullable()->after('last_expertise_at');
            }
            if (! Schema::hasColumn('vehicles', 'last_expertise_report_no')) {
                $table->string('last_expertise_report_no', 64)->nullable()->after('last_expertise_company');
            }
            if (! Schema::hasColumn('vehicles', 'warranty_expires_on')) {
                $table->date('warranty_expires_on')->nullable()->after('last_expertise_report_no');
            }
        });

        if (Schema::hasTable('vehicle_maintenance_records')) {
            return;
        }

        Schema::create('vehicle_maintenance_records', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->date('performed_at');
            $table->unsignedInteger('km')->nullable();
            $table->string('service_name', 160);
            $table->string('service_type', 32)->default('specialist');
            $table->string('maintenance_type', 32)->default('periodic');
            $table->text('description')->nullable();
            $table->decimal('cost', 14, 2)->nullable();
            $table->foreignId('treasury_account_id')->nullable()->constrained('treasury_accounts')->nullOnDelete();
            $table->string('invoice_no', 128)->nullable();
            $table->date('next_service_due_at')->nullable();
            $table->unsignedInteger('next_service_due_km')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'vehicle_id', 'performed_at'], 'vmr_tenant_vehicle_date_idx');
            $table->index(['tenant_id', 'performed_at'], 'vmr_tenant_date_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicle_maintenance_records');

        Schema::table('vehicles', function (Blueprint $table): void {
            $table->dropColumn([
                'damage_record',
                'accident_record',
                'chassis_status',
                'engine_status',
                'service_history',
                'key_count',
                'body_condition',
                'painted_parts_count',
                'changed_parts_count',
                'last_expertise_at',
                'last_expertise_company',
                'last_expertise_report_no',
                'warranty_expires_on',
            ]);
        });
    }
};
