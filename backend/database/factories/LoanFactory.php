<?php

namespace Database\Factories;

use App\Models\Loan;
use App\Models\LoanInstallment;

/**
 * @extends TenantOwnedFactory<Loan>
 */
class LoanFactory extends TenantOwnedFactory
{
    protected $model = Loan::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'lender_name' => fake()->company().' Bank',
            'principal' => 120000,
            'interest_rate' => 2.5,
            'start_date' => now()->startOfMonth()->toDateString(),
            'term_count' => 3,
            'installment_amount' => 40000,
        ];
    }

    /**
     * Kredi oluşturulduktan sonra `term_count` kadar taksit üretir.
     */
    public function withInstallments(): static
    {
        return $this->afterCreating(function (Loan $loan): void {
            for ($i = 1; $i <= (int) $loan->term_count; $i++) {
                LoanInstallment::query()->create([
                    'loan_id' => $loan->id,
                    'sequence' => $i,
                    'due_date' => $loan->start_date->copy()->addMonths($i - 1)->toDateString(),
                    'amount' => $loan->installment_amount,
                ]);
            }
        });
    }
}
