<?php

namespace Database\Factories;

use App\Models\Expense;

/**
 * @extends TenantOwnedFactory<Expense>
 */
class ExpenseFactory extends TenantOwnedFactory
{
    protected $model = Expense::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'amount' => 1500,
            'occurred_at' => now(),
            'description' => 'Test gideri',
        ];
    }
}
