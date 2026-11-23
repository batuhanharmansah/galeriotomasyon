<?php

namespace Database\Factories;

use App\Models\TreasuryAccount;

/**
 * @extends TenantOwnedFactory<TreasuryAccount>
 */
class TreasuryAccountFactory extends TenantOwnedFactory
{
    protected $model = TreasuryAccount::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'type' => 'cash',
            'name' => 'Kasa '.fake()->unique()->numerify('###'),
            'current_balance' => 0,
            'is_active' => true,
        ];
    }

    public function withBalance(float $balance): static
    {
        return $this->state(fn (): array => ['current_balance' => $balance]);
    }
}
