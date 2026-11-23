<?php

namespace Tests\Feature;

use App\Models\Expense;
use App\Models\TreasuryMovement;
use Database\Factories\ExpenseCategoryFactory;
use Database\Factories\ExpenseFactory;
use Database\Factories\TreasuryAccountFactory;
use Database\Factories\VehicleFactory;
use Tests\Support\ApiTestCase;

/**
 * Gider oluştur / güncelle / sil → kasa bakiyesi ve TreasuryMovement senkron kalmalı.
 */
class ExpenseTreasurySyncTest extends ApiTestCase
{
    public function test_creating_expense_with_account_decrements_balance_and_writes_one_movement(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(10000)->create();
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $category = ExpenseCategoryFactory::new()->forTenant($tenant)->create();

        $this->actingAsMember($owner, $tenant);

        $response = $this->postJson('/api/v1/expenses', [
            'vehicle_id' => $vehicle->id,
            'expense_category_id' => $category->id,
            'treasury_account_id' => $account->id,
            'amount' => 1250.50,
            'occurred_at' => '2026-03-10 12:00:00',
            'description' => 'Lastik değişimi',
        ])->assertCreated();

        $this->assertMoney(1250.50, $response->json('amount'));
        $this->assertMoney(8749.50, $this->treasuryBalance($account->id));

        $this->assertDatabaseCount('treasury_movements', 1);
        $this->assertDatabaseHas('treasury_movements', [
            'treasury_account_id' => $account->id,
            'tenant_id' => $tenant->id,
            'direction' => 'out',
            'amount' => 1250.50,
            'reference_type' => Expense::class,
            'reference_id' => $response->json('id'),
        ]);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'expense.created']);
    }

    public function test_expense_without_account_does_not_touch_treasury(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(500)->create();
        $this->actingAsMember($owner, $tenant);

        $this->postJson('/api/v1/expenses', [
            'amount' => 100,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertCreated();

        $this->assertMoney(500, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 0);
    }

    public function test_expense_validation_rejects_non_positive_amount(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $this->actingAsMember($owner, $tenant);

        $this->postJson('/api/v1/expenses', ['amount' => 0, 'occurred_at' => now()->toDateTimeString()])
            ->assertStatus(422)->assertJsonValidationErrors('amount');
        $this->postJson('/api/v1/expenses', ['amount' => -5, 'occurred_at' => now()->toDateTimeString()])
            ->assertStatus(422)->assertJsonValidationErrors('amount');
        $this->postJson('/api/v1/expenses', ['occurred_at' => now()->toDateTimeString()])
            ->assertStatus(422)->assertJsonValidationErrors('amount');
    }

    public function test_updating_amount_replaces_movement_without_double_counting(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(10000)->create();
        $this->actingAsMember($owner, $tenant);

        $id = $this->postJson('/api/v1/expenses', [
            'treasury_account_id' => $account->id,
            'amount' => 1000,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertCreated()->json('id');
        $this->assertMoney(9000, $this->treasuryBalance($account->id));

        $this->patchJson("/api/v1/expenses/{$id}", ['amount' => 2500])->assertOk();

        $this->assertMoney(7500, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 1);
        $this->assertDatabaseHas('treasury_movements', ['reference_type' => Expense::class, 'reference_id' => $id, 'amount' => 2500]);

        // Tutarı düşür.
        $this->patchJson("/api/v1/expenses/{$id}", ['amount' => 400])->assertOk();
        $this->assertMoney(9600, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 1);
    }

    public function test_moving_expense_to_another_account_restores_old_and_charges_new(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $first = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(5000)->create();
        $second = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(3000)->create();
        $this->actingAsMember($owner, $tenant);

        $id = $this->postJson('/api/v1/expenses', [
            'treasury_account_id' => $first->id,
            'amount' => 800,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertCreated()->json('id');

        $this->patchJson("/api/v1/expenses/{$id}", ['treasury_account_id' => $second->id])->assertOk();

        $this->assertMoney(5000, $this->treasuryBalance($first->id));
        $this->assertMoney(2200, $this->treasuryBalance($second->id));
        $this->assertDatabaseCount('treasury_movements', 1);
        $this->assertDatabaseHas('treasury_movements', ['treasury_account_id' => $second->id, 'reference_id' => $id]);
    }

    public function test_detaching_account_from_expense_restores_balance_and_removes_movement(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(5000)->create();
        $this->actingAsMember($owner, $tenant);

        $id = $this->postJson('/api/v1/expenses', [
            'treasury_account_id' => $account->id,
            'amount' => 800,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertCreated()->json('id');

        $this->patchJson("/api/v1/expenses/{$id}", ['treasury_account_id' => null])->assertOk();

        $this->assertMoney(5000, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 0);
    }

    public function test_deleting_expense_restores_balance_and_removes_movement(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(5000)->create();
        $this->actingAsMember($owner, $tenant);

        $id = $this->postJson('/api/v1/expenses', [
            'treasury_account_id' => $account->id,
            'amount' => 1200,
            'occurred_at' => now()->toDateTimeString(),
        ])->assertCreated()->json('id');
        $this->assertMoney(3800, $this->treasuryBalance($account->id));

        $this->deleteJson("/api/v1/expenses/{$id}")->assertNoContent();

        $this->assertMoney(5000, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 0);
        $this->assertDatabaseMissing('expenses', ['id' => $id]);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'expense.deleted']);
    }

    public function test_treasury_movement_ledger_matches_balance_after_mixed_operations(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/treasury-accounts/{$account->id}/movements", [
            'direction' => 'in', 'amount' => 10000, 'occurred_at' => now()->toDateTimeString(),
        ])->assertOk();

        $a = $this->postJson('/api/v1/expenses', ['treasury_account_id' => $account->id, 'amount' => 300, 'occurred_at' => now()->toDateTimeString()])->json('id');
        $b = $this->postJson('/api/v1/expenses', ['treasury_account_id' => $account->id, 'amount' => 700, 'occurred_at' => now()->toDateTimeString()])->json('id');
        $this->patchJson("/api/v1/expenses/{$a}", ['amount' => 450])->assertOk();
        $this->deleteJson("/api/v1/expenses/{$b}")->assertNoContent();

        $ledger = TreasuryMovement::withoutGlobalScopes()->where('treasury_account_id', $account->id)->get()
            ->sum(fn (TreasuryMovement $m) => $m->direction === 'in' ? (float) $m->amount : -(float) $m->amount);

        $this->assertMoney($ledger, $this->treasuryBalance($account->id), 'Defter toplamı ile current_balance tutarsız.');
        $this->assertMoney(9550, $this->treasuryBalance($account->id));
    }

    public function test_expense_requires_expenses_manage_permission(): void
    {
        $tenant = $this->createTenant();
        $viewer = $this->createMember($tenant, ['expenses.view']);
        $expense = ExpenseFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($viewer, $tenant);

        $this->getJson('/api/v1/expenses')->assertOk();
        $this->postJson('/api/v1/expenses', ['amount' => 5, 'occurred_at' => now()->toDateTimeString()])->assertForbidden();
        $this->patchJson("/api/v1/expenses/{$expense->id}", ['amount' => 5])->assertForbidden();
        $this->deleteJson("/api/v1/expenses/{$expense->id}")->assertForbidden();
    }
}
