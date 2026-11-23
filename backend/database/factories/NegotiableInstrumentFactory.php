<?php

namespace Database\Factories;

use App\Models\NegotiableInstrument;

/**
 * @extends TenantOwnedFactory<NegotiableInstrument>
 */
class NegotiableInstrumentFactory extends TenantOwnedFactory
{
    protected $model = NegotiableInstrument::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'direction' => 'received',
            'instrument_type' => 'check',
            'party_name' => fake()->company(),
            'amount' => 25000,
            'due_date' => now()->addDays(30)->toDateString(),
            'status' => 'pending',
        ];
    }
}
