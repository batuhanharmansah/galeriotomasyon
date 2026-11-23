<?php

namespace Database\Factories;

use App\Models\Employee;

/**
 * @extends TenantOwnedFactory<Employee>
 */
class EmployeeFactory extends TenantOwnedFactory
{
    protected $model = Employee::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'name' => fake()->name(),
            'salary_amount' => 30000,
            'opening_balance' => 0,
            'payment_cycle' => 1,
            'payment_period' => 'month',
        ];
    }
}
