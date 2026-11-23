<?php

namespace Database\Factories;

use App\Models\Partner;

/**
 * @extends TenantOwnedFactory<Partner>
 */
class PartnerFactory extends TenantOwnedFactory
{
    protected $model = Partner::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'name' => fake()->name(),
            'share_percent' => 50,
            'sort_order' => 0,
        ];
    }
}
