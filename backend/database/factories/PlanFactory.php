<?php

namespace Database\Factories;

use App\Models\Plan;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Plan>
 */
class PlanFactory extends Factory
{
    protected $model = Plan::class;

    public function definition(): array
    {
        return [
            'name' => 'Standard',
            'slug' => 'standard-'.fake()->unique()->bothify('????##'),
            'price_monthly' => 1000,
            'trial_days' => 14,
            'max_users' => 10,
            'is_active' => true,
        ];
    }
}
