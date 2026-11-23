<?php

namespace Database\Factories;

use App\Models\RecurringTransaction;

/**
 * @extends TenantOwnedFactory<RecurringTransaction>
 */
class RecurringTransactionFactory extends TenantOwnedFactory
{
    protected $model = RecurringTransaction::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'treasury_account_id' => TreasuryAccountFactory::new(),
            'name' => 'Kira',
            'direction' => 'out',
            'amount' => 1000,
            'frequency' => 'monthly',
            'day_of_month' => 1,
            'start_date' => now()->subDay()->toDateString(),
            'next_run_at' => now()->subHour(),
            'is_active' => true,
        ];
    }
}
