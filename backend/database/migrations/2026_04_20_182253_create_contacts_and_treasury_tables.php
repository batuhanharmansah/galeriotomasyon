<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('type')->default('customer');
            $table->string('name');
            $table->string('phone')->nullable();
            $table->string('email')->nullable();
            $table->string('tax_id')->nullable();
            $table->text('notes')->nullable();
            $table->decimal('balance', 14, 2)->default(0);
            $table->timestamps();

            $table->index(['tenant_id', 'type']);
        });

        Schema::create('contact_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('contact_id')->constrained()->cascadeOnDelete();
            $table->timestamp('occurred_at');
            $table->string('entry_type')->default('adjustment');
            $table->text('description')->nullable();
            $table->decimal('amount', 14, 2);
            $table->nullableMorphs('source');
            $table->timestamps();

            $table->index(['tenant_id', 'occurred_at']);
        });

        Schema::create('treasury_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('type')->default('cash');
            $table->string('name');
            $table->string('iban')->nullable();
            $table->string('bank_name')->nullable();
            $table->decimal('current_balance', 14, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['tenant_id', 'type']);
        });

        Schema::create('treasury_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('treasury_account_id')->constrained()->cascadeOnDelete();
            $table->timestamp('occurred_at');
            $table->string('direction');
            $table->decimal('amount', 14, 2);
            $table->text('description')->nullable();
            $table->nullableMorphs('reference');
            $table->timestamps();

            $table->index(['tenant_id', 'occurred_at']);
        });

        Schema::create('treasury_transfers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('from_account_id')->constrained('treasury_accounts')->cascadeOnDelete();
            $table->foreignId('to_account_id')->constrained('treasury_accounts')->cascadeOnDelete();
            $table->decimal('amount', 14, 2);
            $table->timestamp('occurred_at');
            $table->text('note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('treasury_transfers');
        Schema::dropIfExists('treasury_movements');
        Schema::dropIfExists('treasury_accounts');
        Schema::dropIfExists('contact_movements');
        Schema::dropIfExists('contacts');
    }
};
