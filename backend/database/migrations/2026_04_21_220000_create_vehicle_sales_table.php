<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicle_sales', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('contact_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('treasury_account_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('sale_price', 14, 2);
            $table->string('sale_invoice_no', 128)->nullable();
            $table->timestamp('sold_at');
            $table->string('payment_method', 32)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'vehicle_id']);
            $table->index(['tenant_id', 'sold_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicle_sales');
    }
};
