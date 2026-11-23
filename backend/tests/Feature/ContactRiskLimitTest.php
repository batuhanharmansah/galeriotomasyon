<?php

namespace Tests\Feature;

use Database\Factories\ContactFactory;
use Tests\Support\ApiTestCase;

/**
 * Cari hareketi ve risk limiti (`warn` geçer, `block` 422 ile engeller).
 */
class ContactRiskLimitTest extends ApiTestCase
{
    private function movementPayload(float $amount, string $type = 'debit'): array
    {
        return [
            'occurred_at' => now()->toDateTimeString(),
            'entry_type' => $type,
            'amount' => $amount,
            'description' => 'Test hareketi',
        ];
    }

    public function test_movement_updates_contact_balance_and_stores_row(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $contact = ContactFactory::new()->forTenant($tenant)->create(['balance' => 100]);
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(400))->assertCreated();
        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(-150, 'payment'))->assertCreated();

        $this->assertDatabaseHas('contacts', ['id' => $contact->id, 'balance' => 350]);
        $this->assertDatabaseCount('contact_movements', 2);
        $this->assertDatabaseHas('contact_movements', ['contact_id' => $contact->id, 'tenant_id' => $tenant->id, 'amount' => -150]);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'contact.movement_created']);
    }

    public function test_block_limit_rejects_movement_exceeding_limit_with_422(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $contact = ContactFactory::new()->forTenant($tenant)->withRiskLimit(1000, 'block')->create(['balance' => 800]);
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(300))
            ->assertStatus(422)
            ->assertJsonFragment(['message' => 'Bu işlem carinin tanımlı risk limitini aşıyor. İşlem engellendi.']);

        $this->assertDatabaseHas('contacts', ['id' => $contact->id, 'balance' => 800]);
        $this->assertDatabaseCount('contact_movements', 0);
    }

    public function test_block_limit_allows_movement_up_to_exact_limit(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $contact = ContactFactory::new()->forTenant($tenant)->withRiskLimit(1000, 'block')->create(['balance' => 800]);
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(200))->assertCreated();

        $this->assertDatabaseHas('contacts', ['id' => $contact->id, 'balance' => 1000]);
    }

    public function test_warn_limit_lets_movement_through_even_when_exceeded(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $contact = ContactFactory::new()->forTenant($tenant)->withRiskLimit(1000, 'warn')->create(['balance' => 900]);
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(5000))->assertCreated();

        $this->assertDatabaseHas('contacts', ['id' => $contact->id, 'balance' => 5900]);
    }

    public function test_contact_without_limit_is_never_blocked(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $contact = ContactFactory::new()->forTenant($tenant)->create(['risk_limit_action' => 'block', 'risk_limit_amount' => null]);
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(9999999))->assertCreated();
    }

    public function test_risk_limit_can_be_configured_by_financial_users_via_api(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $this->actingAsMember($owner, $tenant);

        $id = $this->postJson('/api/v1/contacts', [
            'type' => 'customer', 'name' => 'Riskli Cari',
            'risk_limit_amount' => 2000, 'risk_limit_action' => 'block',
        ])->assertCreated()->json('id');

        $this->assertDatabaseHas('contacts', ['id' => $id, 'risk_limit_amount' => 2000, 'risk_limit_action' => 'block']);

        $this->postJson('/api/v1/contacts', [
            'type' => 'customer', 'name' => 'Bad', 'risk_limit_action' => 'explode',
        ])->assertStatus(422)->assertJsonValidationErrors('risk_limit_action');
    }

    public function test_movement_validation(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $contact = ContactFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/contacts/{$contact->id}/movements", ['entry_type' => 'debit'])
            ->assertStatus(422)->assertJsonValidationErrors(['amount', 'occurred_at']);
        $this->postJson("/api/v1/contacts/{$contact->id}/movements", ['amount' => 'abc', 'entry_type' => 'debit', 'occurred_at' => now()->toDateTimeString()])
            ->assertStatus(422)->assertJsonValidationErrors('amount');
    }

    public function test_movement_requires_contacts_manage(): void
    {
        $tenant = $this->createTenant();
        $viewer = $this->createMember($tenant, ['contacts.view']);
        $contact = ContactFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($viewer, $tenant);

        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(10))->assertForbidden();
    }

    public function test_payment_that_reduces_debt_is_not_blocked_when_contact_is_over_limit(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $contact = ContactFactory::new()->forTenant($tenant)->withRiskLimit(1000, 'block')->create(['balance' => 1500]);
        $this->actingAsMember($owner, $tenant);

        // Limit aşılmış (1500 > 1000): tahsilat 1500 -> 1200 hâlâ limit üstünde ama girilebilmeli.
        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(-300, 'payment'))->assertCreated();
        $this->assertDatabaseHas('contacts', ['id' => $contact->id, 'balance' => 1200]);

        // Borcu artıran hareket hâlâ engellenmeli.
        $this->postJson("/api/v1/contacts/{$contact->id}/movements", $this->movementPayload(50))->assertStatus(422);
        $this->assertDatabaseHas('contacts', ['id' => $contact->id, 'balance' => 1200]);
    }
}
