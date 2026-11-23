<?php

namespace Tests\Feature;

use App\Models\LoanInstallment;
use Database\Factories\LoanFactory;
use Tests\Support\ApiTestCase;

/**
 * Kredi oluşturma (taksit planı) ve taksit ödeme akışı.
 */
class LoanInstallmentPaymentTest extends ApiTestCase
{
    public function test_creating_loan_generates_monthly_installment_schedule(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $this->actingAsMember($owner, $tenant);

        $response = $this->postJson('/api/v1/loans', [
            'lender_name' => 'Ziraat',
            'principal' => 90000,
            'interest_rate' => 2.1,
            'start_date' => '2026-01-31',
            'term_count' => 3,
            'installment_amount' => 31000,
        ])->assertCreated();

        $installments = $response->json('installments');
        $this->assertCount(3, $installments);
        $this->assertSame([1, 2, 3], array_column($installments, 'sequence'));
        foreach ($installments as $row) {
            $this->assertMoney(31000, $row['amount']);
            $this->assertMoney(0, $row['paid_amount']);
            $this->assertNull($row['paid_at']);
        }
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'loan.created']);
    }

    public function test_full_payment_marks_installment_paid(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $loan = LoanFactory::new()->forTenant($tenant)->withInstallments()->create();
        $installment = $loan->installments()->orderBy('sequence')->first();
        $this->actingAsMember($owner, $tenant);

        $response = $this->postJson("/api/v1/loan-installments/{$installment->id}/pay", [
            'amount' => 40000,
            'paid_at' => '2026-02-01 09:00:00',
        ])->assertOk();

        $this->assertMoney(40000, $response->json('paid_amount'));
        $this->assertNotNull($response->json('paid_at'));
        $this->assertDatabaseHas('loan_installments', ['id' => $installment->id, 'paid_amount' => 40000]);
        $this->assertNotNull(LoanInstallment::query()->find($installment->id)->paid_at);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'loan.installment_paid']);
    }

    public function test_partial_payments_accumulate_and_complete_installment(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $loan = LoanFactory::new()->forTenant($tenant)->withInstallments()->create();
        $installment = $loan->installments()->orderBy('sequence')->first();
        $this->actingAsMember($owner, $tenant);

        $first = $this->postJson("/api/v1/loan-installments/{$installment->id}/pay", [
            'amount' => 15000, 'paid_at' => now()->toDateTimeString(),
        ])->assertOk();
        $this->assertMoney(15000, $first->json('paid_amount'));
        $this->assertNull($first->json('paid_at'), 'Kısmi ödemede paid_at set edilmemeli.');

        $second = $this->postJson("/api/v1/loan-installments/{$installment->id}/pay", [
            'amount' => 25000, 'paid_at' => now()->toDateTimeString(),
        ])->assertOk();
        $this->assertMoney(40000, $second->json('paid_amount'));
        $this->assertNotNull($second->json('paid_at'));

        // Diğer taksitler etkilenmemeli.
        $this->assertDatabaseHas('loan_installments', ['loan_id' => $loan->id, 'sequence' => 2, 'paid_amount' => 0]);
    }

    public function test_payment_validation(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $loan = LoanFactory::new()->forTenant($tenant)->withInstallments()->create();
        $installment = $loan->installments()->first();
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/loan-installments/{$installment->id}/pay", ['paid_at' => now()->toDateTimeString()])
            ->assertStatus(422)->assertJsonValidationErrors('amount');
        $this->postJson("/api/v1/loan-installments/{$installment->id}/pay", ['amount' => 0, 'paid_at' => now()->toDateTimeString()])
            ->assertStatus(422)->assertJsonValidationErrors('amount');
        $this->postJson("/api/v1/loan-installments/{$installment->id}/pay", ['amount' => 10])
            ->assertStatus(422)->assertJsonValidationErrors('paid_at');

        $this->assertDatabaseHas('loan_installments', ['id' => $installment->id, 'paid_amount' => 0]);
    }

    public function test_payment_requires_loans_manage_and_financial_visibility(): void
    {
        $tenant = $this->createTenant();
        $viewer = $this->createMember($tenant, ['loans.view']);
        $noFinancials = $this->createMember($tenant, self::NO_FINANCIALS);
        $loan = LoanFactory::new()->forTenant($tenant)->withInstallments()->create();
        $installment = $loan->installments()->first();
        $payload = ['amount' => 100, 'paid_at' => now()->toDateTimeString()];

        $this->actingAsMember($viewer, $tenant);
        $this->postJson("/api/v1/loan-installments/{$installment->id}/pay", $payload)->assertForbidden();

        $this->actingAsMember($noFinancials, $tenant);
        $this->postJson("/api/v1/loan-installments/{$installment->id}/pay", $payload)
            ->assertStatus(422)->assertJsonValidationErrors('amount');

        $this->assertDatabaseHas('loan_installments', ['id' => $installment->id, 'paid_amount' => 0]);
    }
}
