<?php

namespace Tests\Feature;

use App\Models\VehicleSale;
use App\Services\VehicleSaleService;
use Database\Factories\ContactFactory;
use Database\Factories\TreasuryAccountFactory;
use Database\Factories\VehicleFactory;
use RuntimeException;
use Tests\Support\ApiTestCase;

/**
 * Araç satışı: stok durumu, kasa hareketi ve iptal (geri alma) akışı.
 */
class VehicleSaleFlowTest extends ApiTestCase
{
    public function test_sale_marks_vehicle_sold_and_credits_treasury(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create(['plate' => '34 SAT 001', 'purchase_price' => 500000]);
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(1000)->create();
        $contact = ContactFactory::new()->forTenant($tenant)->create();

        $this->actingAsMember($owner, $tenant);

        $response = $this->postJson('/api/v1/vehicle-sales', [
            'vehicle_id' => $vehicle->id,
            'contact_id' => $contact->id,
            'treasury_account_id' => $account->id,
            'sale_price' => 650000,
            'sale_invoice_no' => 'FTR-001',
            'sold_at' => '2026-03-15 10:00:00',
            'payment_method' => 'cash',
        ])->assertCreated();

        $saleId = $response->json('id');

        $this->assertDatabaseHas('vehicles', [
            'id' => $vehicle->id,
            'status' => 'sold',
            'sale_price' => 650000,
            'sale_invoice_no' => 'FTR-001',
        ]);
        $this->assertMoney(651000, $this->treasuryBalance($account->id));
        $this->assertDatabaseHas('treasury_movements', [
            'treasury_account_id' => $account->id,
            'direction' => 'in',
            'amount' => 650000,
            'reference_type' => VehicleSale::class,
            'reference_id' => $saleId,
            'tenant_id' => $tenant->id,
        ]);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'vehicle_sale.created']);
    }

    public function test_sale_without_treasury_account_only_changes_vehicle(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->postJson('/api/v1/vehicle-sales', [
            'vehicle_id' => $vehicle->id,
            'sale_price' => 100000,
            'sold_at' => now()->toDateTimeString(),
        ])->assertCreated();

        $this->assertDatabaseHas('vehicles', ['id' => $vehicle->id, 'status' => 'sold']);
        $this->assertDatabaseCount('treasury_movements', 0);
    }

    public function test_cancelling_sale_restores_stock_and_reverses_treasury(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(2000)->create();
        $this->actingAsMember($owner, $tenant);

        $saleId = $this->postJson('/api/v1/vehicle-sales', [
            'vehicle_id' => $vehicle->id,
            'treasury_account_id' => $account->id,
            'sale_price' => 300000,
            'sale_invoice_no' => 'FTR-9',
            'sold_at' => now()->toDateTimeString(),
        ])->assertCreated()->json('id');
        $this->assertMoney(302000, $this->treasuryBalance($account->id));

        $this->deleteJson("/api/v1/vehicle-sales/{$saleId}")->assertNoContent();

        $this->assertDatabaseHas('vehicles', [
            'id' => $vehicle->id,
            'status' => 'in_stock',
            'sale_price' => null,
            'sale_invoice_no' => null,
            'sold_at' => null,
        ]);
        $this->assertMoney(2000, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 0);
        $this->assertDatabaseMissing('vehicle_sales', ['id' => $saleId]);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'vehicle_sale.cancelled']);
    }

    public function test_vehicle_can_be_sold_again_after_cancellation(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $payload = ['vehicle_id' => $vehicle->id, 'sale_price' => 100000, 'sold_at' => now()->toDateTimeString()];

        $first = $this->postJson('/api/v1/vehicle-sales', $payload)->assertCreated()->json('id');
        $this->deleteJson("/api/v1/vehicle-sales/{$first}")->assertNoContent();
        $this->postJson('/api/v1/vehicle-sales', $payload)->assertCreated();

        $this->assertDatabaseHas('vehicles', ['id' => $vehicle->id, 'status' => 'sold']);
    }

    public function test_sale_validation(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->postJson('/api/v1/vehicle-sales', ['vehicle_id' => $vehicle->id, 'sale_price' => 0, 'sold_at' => now()->toDateTimeString()])
            ->assertStatus(422)->assertJsonValidationErrors('sale_price');
        $this->postJson('/api/v1/vehicle-sales', ['vehicle_id' => $vehicle->id, 'sale_price' => 10, 'sold_at' => now()->toDateTimeString(), 'payment_method' => 'bitcoin'])
            ->assertStatus(422)->assertJsonValidationErrors('payment_method');
        $this->postJson('/api/v1/vehicle-sales', ['sale_price' => 10, 'sold_at' => now()->toDateTimeString()])
            ->assertStatus(422)->assertJsonValidationErrors('vehicle_id');

        $this->assertDatabaseHas('vehicles', ['id' => $vehicle->id, 'status' => 'in_stock']);
    }

    public function test_service_refuses_to_sell_a_vehicle_that_is_not_in_stock(): void
    {
        $tenant = $this->createTenant();
        $sold = VehicleFactory::new()->forTenant($tenant)->sold()->create();

        $this->expectException(RuntimeException::class);

        app(VehicleSaleService::class)->record($sold, [
            'sale_price' => 1000,
            'sold_at' => now(),
        ]);
    }

    public function test_service_refuses_non_positive_price_and_keeps_vehicle_in_stock(): void
    {
        $tenant = $this->createTenant();
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();

        try {
            app(VehicleSaleService::class)->record($vehicle, ['sale_price' => 0, 'sold_at' => now()]);
            $this->fail('RuntimeException bekleniyordu.');
        } catch (RuntimeException) {
            $this->assertDatabaseHas('vehicles', ['id' => $vehicle->id, 'status' => 'in_stock']);
            $this->assertDatabaseCount('vehicle_sales', 0);
        }
    }

    public function test_sales_routes_are_blocked_without_financials_view(): void
    {
        $tenant = $this->createTenant();
        $limited = $this->createMember($tenant, ['vehicle_sales.view', 'vehicles.view']);
        $this->actingAsMember($limited, $tenant);

        $this->getJson('/api/v1/vehicle-sales')->assertForbidden();
    }
}
