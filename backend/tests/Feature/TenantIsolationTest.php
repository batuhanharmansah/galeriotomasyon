<?php

namespace Tests\Feature;

use Database\Factories\BudgetFactory;
use Database\Factories\ContactFactory;
use Database\Factories\EmployeeFactory;
use Database\Factories\ExpenseFactory;
use Database\Factories\FixedAssetFactory;
use Database\Factories\LoanFactory;
use Database\Factories\NegotiableInstrumentFactory;
use Database\Factories\PartnerFactory;
use Database\Factories\ProductFactory;
use Database\Factories\QuoteFactory;
use Database\Factories\RecurringTransactionFactory;
use Database\Factories\TreasuryAccountFactory;
use Database\Factories\VehicleFactory;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApiTestCase;

/**
 * A kiracısının kayıtları B kiracısı tarafından görülemez / değiştirilemez / silinemez.
 */
class TenantIsolationTest extends ApiTestCase
{
    /**
     * @return array<string, array{0: string, 1: class-string, 2: string, 3: array<string, mixed>, 4: string, 5: bool}>
     *                                                                                                                  [uri, factory, table, patchPayload, patchedColumn, hasShowRoute]
     */
    public static function resources(): array
    {
        return [
            'vehicles' => ['/api/v1/vehicles', VehicleFactory::class, 'vehicles', ['plate' => 'HACKED'], 'plate', true],
            'contacts' => ['/api/v1/contacts', ContactFactory::class, 'contacts', ['name' => 'HACKED'], 'name', true],
            'treasury accounts' => ['/api/v1/treasury-accounts', TreasuryAccountFactory::class, 'treasury_accounts', ['name' => 'HACKED'], 'name', true],
            'expenses' => ['/api/v1/expenses', ExpenseFactory::class, 'expenses', ['description' => 'HACKED'], 'description', true],
            'instruments' => ['/api/v1/instruments', NegotiableInstrumentFactory::class, 'negotiable_instruments', ['party_name' => 'HACKED'], 'party_name', true],
            'loans' => ['/api/v1/loans', LoanFactory::class, 'loans', ['lender_name' => 'HACKED'], 'lender_name', true],
            'employees' => ['/api/v1/employees', EmployeeFactory::class, 'employees', ['name' => 'HACKED'], 'name', true],
            'partners' => ['/api/v1/partners', PartnerFactory::class, 'partners', ['name' => 'HACKED'], 'name', true],
            'quotes' => ['/api/v1/quotes', QuoteFactory::class, 'quotes', ['title' => 'HACKED'], 'title', true],
            'products' => ['/api/v1/products', ProductFactory::class, 'products', ['name' => 'HACKED'], 'name', false],
            'fixed assets' => ['/api/v1/fixed-assets', FixedAssetFactory::class, 'fixed_assets', ['name' => 'HACKED'], 'name', false],
            'budgets' => ['/api/v1/budgets', BudgetFactory::class, 'budgets', ['name' => 'HACKED'], 'name', false],
            'recurring transactions' => ['/api/v1/recurring-transactions', RecurringTransactionFactory::class, 'recurring_transactions', ['name' => 'HACKED'], 'name', false],
        ];
    }

    /**
     * @param  class-string  $factory
     * @param  array<string, mixed>  $patch
     */
    #[DataProvider('resources')]
    public function test_other_tenant_cannot_read_update_or_delete(
        string $uri,
        string $factory,
        string $table,
        array $patch,
        string $column,
        bool $hasShowRoute,
    ): void {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $ownerB = $this->createMember($tenantB, 'owner');

        $recordA = $factory::new()->forTenant($tenantA)->create();
        $originalValue = DB::table($table)->where('id', $recordA->id)->value($column);

        $this->actingAsMember($ownerB, $tenantB);

        // Liste: A'nın kaydı B'nin listesinde görünmemeli.
        $index = $this->getJson($uri)->assertOk();
        $this->assertNotContains($recordA->id, $index->json('data.*.id') ?? [], 'Liste başka kiracının kaydını sızdırdı.');

        if ($hasShowRoute) {
            $this->getJson("{$uri}/{$recordA->id}")->assertNotFound();
        }

        $this->patchJson("{$uri}/{$recordA->id}", $patch)->assertNotFound();
        $this->deleteJson("{$uri}/{$recordA->id}")->assertNotFound();

        $this->assertDatabaseHas($table, ['id' => $recordA->id, $column => $originalValue]);
    }

    public function test_search_endpoint_does_not_leak_other_tenant_records(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $ownerB = $this->createMember($tenantB, 'owner');

        VehicleFactory::new()->forTenant($tenantA)->create(['plate' => '34 SECRET 001']);
        ContactFactory::new()->forTenant($tenantA)->create(['name' => 'Gizli Musteri']);

        $this->actingAsMember($ownerB, $tenantB);

        $this->getJson('/api/v1/vehicles?q=SECRET')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/contacts?q=Gizli')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_user_cannot_use_tenant_header_of_a_tenant_they_do_not_belong_to(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $ownerB = $this->createMember($tenantB, 'owner');
        VehicleFactory::new()->forTenant($tenantA)->create();

        $this->actingAsMember($ownerB, $tenantA);

        $this->getJson('/api/v1/vehicles')->assertForbidden();
    }

    public function test_tenant_header_is_required_and_must_exist(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');

        $this->actingAsMember($owner, $tenant);

        $this->withHeader('X-Tenant-Id', '')->getJson('/api/v1/vehicles')->assertStatus(422);
        $this->withHeader('X-Tenant-Id', '999999')->getJson('/api/v1/vehicles')->assertNotFound();
    }

    public function test_cannot_reference_other_tenant_records_in_foreign_keys(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $ownerB = $this->createMember($tenantB, 'owner');

        $vehicleA = VehicleFactory::new()->forTenant($tenantA)->create();
        $accountA = TreasuryAccountFactory::new()->forTenant($tenantA)->withBalance(1000)->create();
        $contactA = ContactFactory::new()->forTenant($tenantA)->create();
        $accountB = TreasuryAccountFactory::new()->forTenant($tenantB)->withBalance(1000)->create();

        $this->actingAsMember($ownerB, $tenantB);

        $this->postJson('/api/v1/expenses', [
            'vehicle_id' => $vehicleA->id,
            'amount' => 100,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('vehicle_id');

        $this->postJson('/api/v1/expenses', [
            'treasury_account_id' => $accountA->id,
            'amount' => 100,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('treasury_account_id');

        $this->postJson('/api/v1/treasury-transfers', [
            'from_account_id' => $accountB->id,
            'to_account_id' => $accountA->id,
            'amount' => 50,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('to_account_id');

        $this->postJson('/api/v1/vehicle-sales', [
            'vehicle_id' => $vehicleA->id,
            'sale_price' => 100000,
            'sold_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('vehicle_id');

        $this->postJson('/api/v1/quotes', [
            'title' => 'Teklif',
            'contact_id' => $contactA->id,
            'items' => [['description' => 'Kalem', 'quantity' => 1, 'unit_price' => 10]],
        ])->assertStatus(422)->assertJsonValidationErrors('contact_id');

        $this->assertMoney(1000, $this->treasuryBalance($accountA->id));
        $this->assertMoney(1000, $this->treasuryBalance($accountB->id));
        $this->assertDatabaseCount('expenses', 0);
    }

    public function test_cannot_post_contact_movement_or_account_movement_to_other_tenant(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $ownerB = $this->createMember($tenantB, 'owner');

        $contactA = ContactFactory::new()->forTenant($tenantA)->create();
        $accountA = TreasuryAccountFactory::new()->forTenant($tenantA)->create();

        $this->actingAsMember($ownerB, $tenantB);

        $this->postJson("/api/v1/contacts/{$contactA->id}/movements", [
            'occurred_at' => now()->toDateTimeString(),
            'entry_type' => 'debit',
            'amount' => 100,
        ])->assertNotFound();

        $this->postJson("/api/v1/treasury-accounts/{$accountA->id}/movements", [
            'direction' => 'in',
            'amount' => 100,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertNotFound();

        $this->assertDatabaseCount('contact_movements', 0);
        $this->assertDatabaseCount('treasury_movements', 0);
    }

    public function test_loan_installment_of_other_tenant_cannot_be_paid(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $ownerB = $this->createMember($tenantB, 'owner');

        $loanA = LoanFactory::new()->forTenant($tenantA)->withInstallments()->create();
        $installmentA = $loanA->installments()->first();

        $this->actingAsMember($ownerB, $tenantB);

        $this->postJson("/api/v1/loan-installments/{$installmentA->id}/pay", [
            'amount' => 40000,
            'paid_at' => now()->toDateTimeString(),
        ])->assertNotFound();

        $this->assertMoney(0, DB::table('loan_installments')->where('id', $installmentA->id)->value('paid_amount'));
    }
}
