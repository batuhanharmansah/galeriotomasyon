<?php

namespace Tests\Feature;

use App\Models\TreasuryTransfer;
use Database\Factories\TreasuryAccountFactory;
use Tests\Support\ApiTestCase;

/**
 * Kasa/banka hesapları: açılış bakiyesi, hareketler ve hesaplar arası transfer.
 */
class TreasuryFlowTest extends ApiTestCase
{
    public function test_account_creation_with_opening_balance_writes_opening_movement(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $this->actingAsMember($owner, $tenant);

        $response = $this->postJson('/api/v1/treasury-accounts', [
            'type' => 'bank',
            'name' => 'Garanti Ticari',
            'iban' => 'TR000000000000000000000000',
            'opening_balance' => 7500,
        ])->assertCreated();

        $this->assertMoney(7500, $response->json('current_balance'));
        $this->assertDatabaseHas('treasury_movements', [
            'treasury_account_id' => $response->json('id'),
            'direction' => 'in',
            'amount' => 7500,
            'tenant_id' => $tenant->id,
        ]);
    }

    public function test_account_creation_validates_type(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $this->actingAsMember($owner, $tenant);

        $this->postJson('/api/v1/treasury-accounts', ['type' => 'crypto', 'name' => 'X'])
            ->assertStatus(422)->assertJsonValidationErrors('type');
    }

    public function test_manual_movements_adjust_balance(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(1000)->create();
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/treasury-accounts/{$account->id}/movements", [
            'direction' => 'in', 'amount' => 250, 'occurred_at' => now()->toDateTimeString(),
        ])->assertOk();
        $this->assertMoney(1250, $this->treasuryBalance($account->id));

        $this->postJson("/api/v1/treasury-accounts/{$account->id}/movements", [
            'direction' => 'out', 'amount' => 600, 'occurred_at' => now()->toDateTimeString(),
        ])->assertOk();
        $this->assertMoney(650, $this->treasuryBalance($account->id));

        $this->postJson("/api/v1/treasury-accounts/{$account->id}/movements", [
            'direction' => 'sideways', 'amount' => 1, 'occurred_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('direction');
        $this->postJson("/api/v1/treasury-accounts/{$account->id}/movements", [
            'direction' => 'in', 'amount' => 0, 'occurred_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('amount');

        $this->assertMoney(650, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 2);
    }

    public function test_transfer_moves_money_and_writes_paired_movements(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $from = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(5000)->create();
        $to = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(100)->create();
        $this->actingAsMember($owner, $tenant);

        $response = $this->postJson('/api/v1/treasury-transfers', [
            'from_account_id' => $from->id,
            'to_account_id' => $to->id,
            'amount' => 1750.25,
            'occurred_at' => '2026-04-01 10:00:00',
            'note' => 'Kasa -> banka',
        ])->assertCreated();

        $this->assertMoney(3249.75, $this->treasuryBalance($from->id));
        $this->assertMoney(1850.25, $this->treasuryBalance($to->id));

        $transferId = $response->json('id');
        $this->assertDatabaseCount('treasury_transfers', 1);
        $this->assertDatabaseHas('treasury_movements', [
            'treasury_account_id' => $from->id, 'direction' => 'out', 'amount' => 1750.25,
            'reference_type' => TreasuryTransfer::class, 'reference_id' => $transferId,
        ]);
        $this->assertDatabaseHas('treasury_movements', [
            'treasury_account_id' => $to->id, 'direction' => 'in', 'amount' => 1750.25,
            'reference_type' => TreasuryTransfer::class, 'reference_id' => $transferId,
        ]);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'treasury.transfer']);

        // Transfer toplam parayı değiştirmez.
        $this->assertMoney(5100, $this->treasuryBalance($from->id) + $this->treasuryBalance($to->id));
    }

    public function test_transfer_validation_rejects_same_account_and_bad_amounts(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(1000)->create();
        $other = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(1000)->create();
        $this->actingAsMember($owner, $tenant);

        $this->postJson('/api/v1/treasury-transfers', [
            'from_account_id' => $account->id, 'to_account_id' => $account->id,
            'amount' => 10, 'occurred_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('to_account_id');

        $this->postJson('/api/v1/treasury-transfers', [
            'from_account_id' => $account->id, 'to_account_id' => $other->id,
            'amount' => -10, 'occurred_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('amount');

        $this->postJson('/api/v1/treasury-transfers', [
            'from_account_id' => $account->id, 'to_account_id' => 999999,
            'amount' => 10, 'occurred_at' => now()->toDateTimeString(),
        ])->assertStatus(422)->assertJsonValidationErrors('to_account_id');

        $this->assertMoney(1000, $this->treasuryBalance($account->id));
        $this->assertMoney(1000, $this->treasuryBalance($other->id));
        $this->assertDatabaseCount('treasury_transfers', 0);
    }

    public function test_treasury_write_routes_require_treasury_manage(): void
    {
        $tenant = $this->createTenant();
        $viewer = $this->createMember($tenant, ['treasury.view']);
        $a = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(100)->create();
        $b = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(100)->create();
        $this->actingAsMember($viewer, $tenant);

        $this->getJson('/api/v1/treasury-accounts')->assertOk();
        $this->postJson('/api/v1/treasury-transfers', [
            'from_account_id' => $a->id, 'to_account_id' => $b->id, 'amount' => 10, 'occurred_at' => now()->toDateTimeString(),
        ])->assertForbidden();
        $this->postJson("/api/v1/treasury-accounts/{$a->id}/movements", [
            'direction' => 'out', 'amount' => 10, 'occurred_at' => now()->toDateTimeString(),
        ])->assertForbidden();

        $this->assertMoney(100, $this->treasuryBalance($a->id));
    }
}
