<?php

namespace Database\Factories;

use App\Models\ExpenseCategory;

/**
 * @extends TenantOwnedFactory<ExpenseCategory>
 */
class ExpenseCategoryFactory extends TenantOwnedFactory
{
    protected $model = ExpenseCategory::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'name' => 'Kategori '.fake()->unique()->numerify('####'),
        ];
    }
}
