<?php

namespace Database\Factories;

use App\Models\Quote;

/**
 * @extends TenantOwnedFactory<Quote>
 */
class QuoteFactory extends TenantOwnedFactory
{
    protected $model = Quote::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'title' => 'Teklif '.fake()->unique()->numerify('###'),
            'currency' => 'TRY',
            'status' => 'draft',
            'total' => 0,
        ];
    }
}
