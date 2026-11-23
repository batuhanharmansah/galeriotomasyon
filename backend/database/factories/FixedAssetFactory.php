<?php

namespace Database\Factories;

use App\Models\FixedAsset;

/**
 * @extends TenantOwnedFactory<FixedAsset>
 */
class FixedAssetFactory extends TenantOwnedFactory
{
    protected $model = FixedAsset::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'name' => 'Demirbaş '.fake()->unique()->numerify('###'),
            'purchase_price' => 8000,
            'current_value' => 6000,
            'purchase_date' => now()->subYear()->toDateString(),
            'useful_life_years' => 5,
        ];
    }
}
