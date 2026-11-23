<?php

namespace Database\Factories;

use App\Models\Vehicle;

/**
 * @extends TenantOwnedFactory<Vehicle>
 */
class VehicleFactory extends TenantOwnedFactory
{
    protected $model = Vehicle::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'plate' => strtoupper(fake()->unique()->bothify('34 ??? ###')),
            'vin' => strtoupper(fake()->unique()->bothify('WVW#############')),
            'km' => fake()->numberBetween(1000, 250000),
            'purchase_price' => 500000,
            'status' => 'in_stock',
            'purchased_at' => now()->subDays(10),
        ];
    }

    public function sold(float $price = 650000): static
    {
        return $this->state(fn (): array => [
            'status' => 'sold',
            'sale_price' => $price,
            'sold_at' => now(),
        ]);
    }
}
