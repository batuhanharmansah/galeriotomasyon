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
use Database\Factories\TreasuryAccountFactory;
use Database\Factories\VehicleFactory;
use PHPUnit\Framework\Attributes\DataProvider;
use Spatie\Permission\PermissionRegistrar;
use Tests\Support\ApiTestCase;

/**
 * RBAC (modül izinleri) + `financials.view` olmayan kullanıcılar için tutar maskeleme.
 */
class RbacFinancialMaskingTest extends ApiTestCase
{
    /**
     * Liste uçlarında maskelenmesi gereken tutar alanları.
     *
     * @return array<string, array{0: string, 1: class-string, 2: list<string>, 3: array<string, mixed>}>
     *                                                                                                    [uri, factory, moneyFields, factoryAttributes]
     */
    public static function readableResources(): array
    {
        return [
            'vehicles' => ['/api/v1/vehicles', VehicleFactory::class, ['purchase_price'], ['purchase_price' => 450000]],
            'contacts' => ['/api/v1/contacts', ContactFactory::class, ['balance'], ['balance' => 1250]],
            'expenses' => ['/api/v1/expenses', ExpenseFactory::class, ['amount'], ['amount' => 777]],
            'instruments' => ['/api/v1/instruments', NegotiableInstrumentFactory::class, ['amount'], ['amount' => 25000]],
            'loans' => ['/api/v1/loans', LoanFactory::class, ['principal', 'installment_amount'], []],
            'employees' => ['/api/v1/employees', EmployeeFactory::class, ['salary_amount', 'opening_balance'], ['salary_amount' => 30000, 'opening_balance' => 100]],
            'partners' => ['/api/v1/partners', PartnerFactory::class, ['share_percent'], ['share_percent' => 40]],
            'budgets' => ['/api/v1/budgets', BudgetFactory::class, ['amount'], ['amount' => 9000]],
            'products' => ['/api/v1/products', ProductFactory::class, ['purchase_price', 'sale_price'], []],
            'quotes' => ['/api/v1/quotes', QuoteFactory::class, ['total'], ['total' => 5000]],
            'fixed assets' => ['/api/v1/fixed-assets', FixedAssetFactory::class, ['purchase_price', 'current_value'], []],
        ];
    }

    /**
     * Yazma girişimlerinde `prohibited` olan tutar alanları:
     * [uri, storePayload, factory, patchPayload, forbiddenKey (store hatası)]. PATCH hata anahtarı patchPayload'dan türetilir.
     *
     * @return array<string, array{0: string, 1: array<string, mixed>, 2: class-string|null, 3: array<string, mixed>, 4: string}>
     */
    public static function financialWrites(): array
    {
        return [
            'vehicles' => [
                '/api/v1/vehicles',
                ['plate' => '34 ZZ 001', 'purchase_price' => 1000],
                VehicleFactory::class,
                ['purchase_price' => 1],
                'purchase_price',
            ],
            'contacts (risk limit)' => [
                '/api/v1/contacts',
                ['type' => 'customer', 'name' => 'Yeni Cari', 'risk_limit_amount' => 5000, 'risk_limit_action' => 'block'],
                ContactFactory::class,
                ['risk_limit_amount' => 1],
                'risk_limit_amount',
            ],
            'instruments' => [
                '/api/v1/instruments',
                ['direction' => 'received', 'instrument_type' => 'check', 'party_name' => 'ACME', 'amount' => 100, 'due_date' => '2030-01-01'],
                NegotiableInstrumentFactory::class,
                ['amount' => 1],
                'amount',
            ],
            'loans' => [
                '/api/v1/loans',
                ['lender_name' => 'Banka', 'principal' => 1000, 'start_date' => '2030-01-01', 'term_count' => 2, 'installment_amount' => 500],
                null,
                [],
                'principal',
            ],
            'employees' => [
                '/api/v1/employees',
                ['name' => 'Personel', 'salary_amount' => 100],
                EmployeeFactory::class,
                ['salary_amount' => 1],
                'salary_amount',
            ],
            'partners' => [
                '/api/v1/partners',
                ['name' => 'Ortak', 'share_percent' => 10],
                PartnerFactory::class,
                ['share_percent' => 1],
                'share_percent',
            ],
            'budgets' => [
                '/api/v1/budgets',
                ['name' => 'Bütçe', 'type' => 'expense', 'amount' => 100, 'start_date' => '2030-01-01'],
                BudgetFactory::class,
                ['amount' => 1],
                'amount',
            ],
            'products' => [
                '/api/v1/products',
                ['name' => 'Ürün', 'sale_price' => 10],
                ProductFactory::class,
                ['sale_price' => 1],
                'sale_price',
            ],
            'quotes' => [
                '/api/v1/quotes',
                ['title' => 'Teklif', 'items' => [['description' => 'Kalem', 'quantity' => 1, 'unit_price' => 10]]],
                QuoteFactory::class,
                ['items' => [['description' => 'Kalem', 'quantity' => 1, 'unit_price' => 10]]],
                'items.0.unit_price',
            ],
            'fixed assets' => [
                '/api/v1/fixed-assets',
                ['name' => 'Demirbaş', 'purchase_price' => 100],
                FixedAssetFactory::class,
                ['current_value' => 1],
                'purchase_price',
            ],
        ];
    }

    /**
     * @param  class-string  $factory
     * @param  list<string>  $moneyFields
     * @param  array<string, mixed>  $attributes
     */
    #[DataProvider('readableResources')]
    public function test_list_masks_money_fields_without_financials_view(string $uri, string $factory, array $moneyFields, array $attributes): void
    {
        $tenant = $this->createTenant();
        $limited = $this->createMember($tenant, self::NO_FINANCIALS);
        $owner = $this->createMember($tenant, 'owner');

        $record = $factory::new()->forTenant($tenant)->create($attributes);
        if ($factory === LoanFactory::class) {
            $record->installments()->create(['sequence' => 1, 'due_date' => now()->toDateString(), 'amount' => 40000]);
        }

        // Pozitif kontrol: finansal yetkisi olan kullanıcı gerçek değeri görmeli.
        $this->actingAsMember($owner, $tenant);
        $ownerRow = $this->getJson($uri)->assertOk()->json('data.0');
        foreach ($moneyFields as $field) {
            $this->assertArrayHasKey($field, $ownerRow);
            $this->assertNotNull($ownerRow[$field], "Owner için {$field} dolu olmalı.");
        }

        // Yetkisiz kullanıcı: tutar alanları null.
        $this->actingAsMember($limited, $tenant);
        $limitedRow = $this->getJson($uri)->assertOk()->json('data.0');
        $this->assertSame($record->id, $limitedRow['id']);
        foreach ($moneyFields as $field) {
            $this->assertArrayHasKey($field, $limitedRow, "{$field} alanı yanıtta bulunmalı (null olarak).");
            $this->assertNull($limitedRow[$field], "{$field} finansal yetkisiz kullanıcıya sızdı.");
        }
    }

    /**
     * @param  array<string, mixed>  $storePayload
     * @param  class-string|null  $factory
     * @param  array<string, mixed>  $patchPayload
     */
    #[DataProvider('financialWrites')]
    public function test_money_writes_are_rejected_without_financials_view(string $uri, array $storePayload, ?string $factory, array $patchPayload, string $forbiddenKey): void
    {
        $tenant = $this->createTenant();
        $limited = $this->createMember($tenant, self::NO_FINANCIALS);
        $this->actingAsMember($limited, $tenant);

        $this->postJson($uri, $storePayload)
            ->assertStatus(422)
            ->assertJsonValidationErrors($forbiddenKey);

        if ($factory !== null && $patchPayload !== []) {
            $record = $factory::new()->forTenant($tenant)->create();
            $before = $record->fresh()->getAttributes();

            $patchKey = array_key_first($patchPayload) === 'items' ? 'items.0.unit_price' : (string) array_key_first($patchPayload);

            $this->patchJson("{$uri}/{$record->id}", $patchPayload)
                ->assertStatus(422)
                ->assertJsonValidationErrors($patchKey);

            $this->assertSame($before, $record->fresh()->getAttributes(), 'Reddedilen PATCH kaydı değiştirmemeli.');
        }
    }

    public function test_vehicle_detail_masks_prices_expenses_and_profit(): void
    {
        $tenant = $this->createTenant();
        $limited = $this->createMember($tenant, self::NO_FINANCIALS);
        $owner = $this->createMember($tenant, 'owner');

        $vehicle = VehicleFactory::new()->forTenant($tenant)->create(['purchase_price' => 400000]);
        ExpenseFactory::new()->forTenant($tenant)->create(['vehicle_id' => $vehicle->id, 'amount' => 2500]);

        $this->actingAsMember($owner, $tenant);
        $ownerJson = $this->getJson("/api/v1/vehicles/{$vehicle->id}")->assertOk()->json();
        $this->assertMoney(2500, $ownerJson['expense_total']);
        $this->assertMoney(2500, $ownerJson['vehicle']['expenses'][0]['amount']);

        $this->actingAsMember($limited, $tenant);
        $json = $this->getJson("/api/v1/vehicles/{$vehicle->id}")->assertOk()->json();

        $this->assertNull($json['vehicle']['purchase_price']);
        $this->assertNull($json['vehicle']['sale_price']);
        $this->assertNull($json['computed_profit']);
        $this->assertNull($json['expense_total']);
        $this->assertNull($json['maintenance_total']);
        $this->assertNull($json['vehicle']['expenses'][0]['amount']);
    }

    public function test_vehicle_create_without_financials_stores_zero_price_and_masks_response(): void
    {
        $tenant = $this->createTenant();
        $limited = $this->createMember($tenant, self::NO_FINANCIALS);
        $this->actingAsMember($limited, $tenant);

        $response = $this->postJson('/api/v1/vehicles', ['plate' => '06 ABC 123'])->assertCreated();

        $this->assertNull($response->json('purchase_price'));
        $this->assertDatabaseHas('vehicles', ['plate' => '06 ABC 123', 'tenant_id' => $tenant->id, 'status' => 'in_stock']);
    }

    public function test_contact_detail_masks_balance_and_movement_amounts(): void
    {
        $tenant = $this->createTenant();
        $limited = $this->createMember($tenant, self::NO_FINANCIALS);
        $contact = ContactFactory::new()->forTenant($tenant)->create(['balance' => 900]);
        $contact->movements()->create([
            'tenant_id' => $tenant->id,
            'occurred_at' => now(),
            'entry_type' => 'debit',
            'amount' => 900,
        ]);

        $this->actingAsMember($limited, $tenant);

        $json = $this->getJson("/api/v1/contacts/{$contact->id}")->assertOk()->json();
        $payload = $json['contact'] ?? $json;

        $this->assertNull($payload['balance']);
        $this->assertStringNotContainsString('900', json_encode($payload['movements'] ?? []), 'Hareket tutarı sızdı.');
    }

    public function test_financial_only_routes_require_financials_view(): void
    {
        $tenant = $this->createTenant();
        $limited = $this->createMember($tenant, array_merge(self::NO_FINANCIALS, ['vehicle_sales.view', 'vehicle_sales.manage', 'reports.view', 'reports.export', 'analytics.view']));
        $this->actingAsMember($limited, $tenant);

        $this->getJson('/api/v1/vehicle-sales')->assertForbidden();
        $this->postJson('/api/v1/vehicle-sales', [])->assertForbidden();
        $this->getJson('/api/v1/reports/financial-period')->assertForbidden();
        $this->getJson('/api/v1/analytics/profit-compare')->assertForbidden();
    }

    public function test_module_permissions_are_enforced_per_route(): void
    {
        $tenant = $this->createTenant();
        $viewOnly = $this->createMember($tenant, ['vehicles.view', 'contacts.view']);
        $nobody = $this->createMember($tenant, []);

        $this->actingAsMember($viewOnly, $tenant);
        $this->getJson('/api/v1/vehicles')->assertOk();
        $this->postJson('/api/v1/vehicles', ['plate' => '34 AA 111'])->assertForbidden();
        $this->getJson('/api/v1/treasury-accounts')->assertForbidden();
        $this->getJson('/api/v1/audit-logs')->assertForbidden();
        $this->getJson('/api/v1/tenant-members')->assertForbidden();

        $this->actingAsMember($nobody, $tenant);
        $this->getJson('/api/v1/vehicles')->assertForbidden();
        $this->getJson('/api/v1/contacts')->assertForbidden();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
    }

    public function test_default_staff_role_has_no_treasury_or_financial_access(): void
    {
        $tenant = $this->createTenant();
        $staff = $this->createMember($tenant, 'staff');
        TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(5000)->create();
        $this->actingAsMember($staff, $tenant);

        $this->getJson('/api/v1/vehicles')->assertOk();
        $this->getJson('/api/v1/treasury-accounts')->assertForbidden();
        $this->getJson('/api/v1/vehicle-sales')->assertForbidden();
        $this->getJson('/api/v1/budgets')->assertForbidden();
    }

    public function test_permissions_do_not_leak_across_tenants(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        // Aynı kullanıcı A'da owner, B'de yalnızca vehicles.view.
        $user = $this->createMember($tenantA, 'owner');
        $user->tenants()->attach($tenantB->id, ['title' => 'Custom']);
        app(PermissionRegistrar::class)->setPermissionsTeamId($tenantB->id);
        $user->givePermissionTo('vehicles.view');

        $this->actingAsMember($user, $tenantA);
        $this->postJson('/api/v1/vehicles', ['plate' => '34 OWN 001', 'purchase_price' => 1])->assertCreated();

        $this->actingAsMember($user, $tenantB);
        $this->getJson('/api/v1/vehicles')->assertOk();
        $this->postJson('/api/v1/vehicles', ['plate' => '34 BAD 001', 'purchase_price' => 1])->assertForbidden();
    }

    public function test_owner_cannot_have_permissions_edited_via_member_endpoint(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $manager = $this->createMember($tenant, ['users.manage']);
        $this->actingAsMember($manager, $tenant);

        $this->patchJson("/api/v1/tenant-members/{$owner->id}", ['direct_permissions' => ['vehicles.view']])
            ->assertStatus(422);
    }
}
