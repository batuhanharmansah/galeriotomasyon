<?php

namespace Database\Factories;

use App\Models\Contact;

/**
 * @extends TenantOwnedFactory<Contact>
 */
class ContactFactory extends TenantOwnedFactory
{
    protected $model = Contact::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'type' => 'customer',
            'name' => fake()->name(),
            'phone' => fake()->numerify('05#########'),
            'email' => fake()->unique()->safeEmail(),
            'balance' => 0,
            'risk_limit_action' => 'warn',
        ];
    }

    public function withRiskLimit(float $amount, string $action = 'block'): static
    {
        return $this->state(fn (): array => [
            'risk_limit_amount' => $amount,
            'risk_limit_action' => $action,
        ]);
    }
}
