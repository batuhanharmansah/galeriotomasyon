<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Tenant;
use App\Models\User;
use Database\Factories\ContactFactory;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\Support\ApiTestCase;

/**
 * Hesap silme (DELETE /v1/me), KVKK kişisel veri dışa aktarma (GET /v1/me/export)
 * ve kullanım koşulları kabulü (POST /v1/me/accept-terms).
 */
class AccountLifecycleTest extends ApiTestCase
{
    private const PASSWORD = 'correct-horse-battery';

    private function member(Tenant $tenant, string $access, string $email): User
    {
        return $this->createMember($tenant, $access, [
            'email' => $email,
            'password' => Hash::make(self::PASSWORD),
        ]);
    }

    // ------------------------------------------------------------------ delete

    public function test_delete_requires_password(): void
    {
        $tenant = $this->createTenant();
        $staff = $this->member($tenant, 'staff', 'staff@example.test');

        $this->actingAsMember($staff, $tenant)
            ->deleteJson('/api/v1/me')
            ->assertStatus(422)
            ->assertJsonValidationErrors('password');

        $this->deleteJson('/api/v1/me', ['password' => 'wrong-password'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('password');

        $this->assertDatabaseHas('users', ['id' => $staff->id]);
    }

    public function test_non_owner_member_is_deleted_but_tenant_data_is_kept(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->member($tenant, 'owner', 'owner@example.test');
        $staff = $this->member($tenant, 'staff', 'staff@example.test');
        ContactFactory::new()->create(['tenant_id' => $tenant->id]);

        $staff->createToken('mobile');

        $this->actingAsMember($staff, $tenant)
            ->deleteJson('/api/v1/me', ['password' => self::PASSWORD])
            ->assertOk()
            ->assertJsonPath('deleted_tenant_ids', []);

        $this->assertDatabaseMissing('users', ['id' => $staff->id]);
        $this->assertDatabaseMissing('tenant_user', ['user_id' => $staff->id]);
        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $staff->id]);
        $this->assertDatabaseHas('users', ['id' => $owner->id]);
        $this->assertDatabaseHas('tenants', ['id' => $tenant->id]);
        $this->assertDatabaseCount('contacts', 1);

        $log = AuditLog::query()->where('action', 'account.deleted')->firstOrFail();
        $this->assertSame($staff->id, $log->properties['deleted_user_id']);
        $this->assertSame(hash('sha256', 'staff@example.test'), $log->properties['email_sha256']);
        $this->assertStringNotContainsString('staff@example.test', json_encode($log->properties));
    }

    public function test_sole_owner_must_confirm_tenant_deletion(): void
    {
        $tenant = $this->createTenant(['name' => 'Silinecek Galeri']);
        $owner = $this->member($tenant, 'owner', 'owner@example.test');

        $this->actingAsMember($owner, $tenant)
            ->deleteJson('/api/v1/me', ['password' => self::PASSWORD])
            ->assertStatus(409)
            ->assertJsonPath('requires_tenant_deletion_confirmation', true)
            ->assertJsonPath('owned_tenants.0.id', $tenant->id)
            ->assertJsonPath('owned_tenants.0.name', 'Silinecek Galeri');

        $this->assertDatabaseHas('users', ['id' => $owner->id]);
        $this->assertDatabaseHas('tenants', ['id' => $tenant->id]);
    }

    public function test_sole_owner_confirmed_deletes_tenant_data_and_orphan_members(): void
    {
        $tenant = $this->createTenant();
        $other = $this->createTenant();
        $owner = $this->member($tenant, 'owner', 'owner@example.test');
        $staff = $this->member($tenant, 'staff', 'staff@example.test');
        $shared = $this->member($tenant, 'staff', 'shared@example.test');
        $shared->tenants()->attach($other->id, ['title' => 'Staff']);
        ContactFactory::new()->create(['tenant_id' => $tenant->id]);
        $keepContact = ContactFactory::new()->create(['tenant_id' => $other->id]);

        $this->actingAsMember($owner, $tenant)
            ->deleteJson('/api/v1/me', ['password' => self::PASSWORD, 'confirm_tenant_deletion' => true])
            ->assertOk()
            ->assertJsonPath('deleted_tenant_ids', [$tenant->id]);

        $this->assertDatabaseMissing('users', ['id' => $owner->id]);
        $this->assertDatabaseMissing('users', ['id' => $staff->id]);
        $this->assertDatabaseHas('users', ['id' => $shared->id]);
        $this->assertDatabaseMissing('tenants', ['id' => $tenant->id]);
        $this->assertDatabaseHas('tenants', ['id' => $other->id]);
        $this->assertDatabaseMissing('contacts', ['tenant_id' => $tenant->id]);
        $this->assertDatabaseHas('contacts', ['id' => $keepContact->id]);
        $this->assertSame(0, DB::table('model_has_roles')->where('model_id', $owner->id)->count());

        $log = AuditLog::query()->where('action', 'account.deleted')->firstOrFail();
        $this->assertSame([$tenant->id], $log->properties['deleted_tenant_ids']);
    }

    public function test_owner_with_co_owner_only_leaves_the_tenant(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->member($tenant, 'owner', 'owner@example.test');
        $coOwner = $this->member($tenant, 'owner', 'co@example.test');

        $this->actingAsMember($owner, $tenant)
            ->deleteJson('/api/v1/me', ['password' => self::PASSWORD])
            ->assertOk()
            ->assertJsonPath('deleted_tenant_ids', []);

        $this->assertDatabaseMissing('users', ['id' => $owner->id]);
        $this->assertDatabaseHas('users', ['id' => $coOwner->id]);
        $this->assertDatabaseHas('tenants', ['id' => $tenant->id]);
    }

    public function test_super_admin_cannot_delete_account_via_api(): void
    {
        $tenant = $this->createTenant();
        $admin = $this->member($tenant, 'owner', 'admin@example.test');
        $admin->forceFill(['is_super_admin' => true])->save();

        $this->actingAsMember($admin, $tenant)
            ->deleteJson('/api/v1/me', ['password' => self::PASSWORD])
            ->assertForbidden();

        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }

    public function test_delete_requires_authentication(): void
    {
        $this->deleteJson('/api/v1/me', ['password' => 'x'])->assertUnauthorized();
    }

    public function test_profile_lists_tenants_that_would_be_deleted(): void
    {
        $tenant = $this->createTenant(['name' => 'Tek Sahip']);
        $owner = $this->member($tenant, 'owner', 'owner@example.test');

        $this->actingAsMember($owner, $tenant)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('owned_tenants_to_delete.0.name', 'Tek Sahip')
            ->assertJsonPath('terms.requires_acceptance', true);
    }

    // ------------------------------------------------------------------ export

    public function test_export_returns_own_personal_data_without_secrets(): void
    {
        $tenant = $this->createTenant(['name' => 'Galerim']);
        $owner = $this->member($tenant, 'owner', 'owner@example.test');
        $this->member($tenant, 'staff', 'staff@example.test');
        $owner->expoPushTokens()->create(['token' => 'ExponentPushToken[abcdefghijkl]', 'device_id' => 'dev-1']);
        $owner->createToken('mobile');

        $response = $this->actingAsMember($owner, $tenant)
            ->getJson('/api/v1/me/export')
            ->assertOk()
            ->assertJsonPath('account.email', 'owner@example.test')
            ->assertJsonPath('memberships.0.tenant_name', 'Galerim')
            ->assertJsonPath('memberships.0.roles.0', 'owner')
            ->assertJsonPath('notification_devices.0.token_masked', '…hijkl]')
            ->assertJsonPath('meta.format_version', 1);

        $this->assertStringContainsString('attachment', (string) $response->headers->get('Content-Disposition'));

        $body = $response->getContent();
        $this->assertStringNotContainsString('staff@example.test', $body, 'Başka kullanıcının verisi sızmamalı');
        $this->assertStringNotContainsString($owner->password, $body);
        $this->assertStringNotContainsString('abcdefghijkl', $body);
        $this->assertArrayNotHasKey('password', $response->json('account'));
        $this->assertDatabaseHas('audit_logs', ['user_id' => $owner->id, 'action' => 'account.exported']);
    }

    public function test_export_requires_authentication(): void
    {
        $this->getJson('/api/v1/me/export')->assertUnauthorized();
    }

    // ------------------------------------------------------------------- terms

    public function test_login_and_profile_report_terms_requirement_then_acceptance_is_recorded(): void
    {
        config(['galeri.terms_version' => 'v2']);
        $tenant = $this->createTenant();
        $user = $this->member($tenant, 'owner', 'owner@example.test');

        $this->postJson('/api/v1/login', ['email' => 'owner@example.test', 'password' => self::PASSWORD])
            ->assertOk()
            ->assertJsonPath('terms.requires_acceptance', true)
            ->assertJsonPath('terms.current_version', 'v2');

        $this->actingAsMember($user, $tenant)
            ->postJson('/api/v1/me/accept-terms', ['version' => 'v1', 'accept' => true])
            ->assertStatus(422)
            ->assertJsonValidationErrors('version');

        $this->postJson('/api/v1/me/accept-terms', ['version' => 'v2'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('accept');

        $this->postJson('/api/v1/me/accept-terms', ['version' => 'v2', 'accept' => true])
            ->assertOk()
            ->assertJsonPath('terms.requires_acceptance', false)
            ->assertJsonPath('terms.accepted_version', 'v2');

        $fresh = $user->fresh();
        $this->assertSame('v2', $fresh->terms_version);
        $this->assertNotNull($fresh->terms_accepted_at);
        $this->assertDatabaseHas('audit_logs', ['user_id' => $user->id, 'action' => 'auth.terms_accepted']);

        // Sürüm yükselince yeniden onay gerekir.
        config(['galeri.terms_version' => 'v3']);
        $this->assertTrue($fresh->fresh()->termsStatus()['requires_acceptance']);
    }
}
