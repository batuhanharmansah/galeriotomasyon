<?php

namespace Database\Factories;

use App\Models\Budget;

/**
 * @extends TenantOwnedFactory<Budget>
 */
class BudgetFactory extends TenantOwnedFactory
{
    protected $model = Budget::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'name' => 'Bütçe '.fake()->unique()->numerify('###'),
            'type' => 'expense',
            'amount' => 10000,
            'start_date' => now()->startOfMonth()->toDateString(),
            'end_date' => now()->endOfMonth()->toDateString(),
        ];
    }
}
