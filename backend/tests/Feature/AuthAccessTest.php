<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use App\Services\RbacBootstrapper;
use Database\Factories\TenantFactory;
use Database\Factories\UserFactory;
use Database\Factories\VehicleFactory;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApiTestCase;

/**
 * Giriş (rate limit dahil), askıya alınmış kiracı, abonelik durumu ve süper-admin uçları.
 */
class AuthAccessTest extends ApiTestCase
{
    private const PASSWORD = 'correct-horse-battery';

    private function userWithPassword(string $email = 'owner@example.test', array $attributes = []): User
    {
        /** @var User $user */
        $user = UserFactory::new()->create([
            'email' => $email,
            'password' => Hash::make(self::PASSWORD),
            ...$attributes,
        ]);

        return $user;
    }

    // ---------------------------------------------------------------- login

    public function test_login_returns_token_user_and_tenants_and_token_is_usable(): void
    {
        $tenant = $this->createTenant();
        $user = $this->userWithPassword();
        $user->tenants()->attach($tenant->id, ['title' => 'Owner']);

        $response = $this->postJson('/api/v1/login', ['email' => $user->email, 'password' => self::PASSWORD])
            ->assertOk()
            ->assertJsonStructure(['token', 'user' => ['id', 'email'], 'tenants']);

        $this->assertArrayNotHasKey('password', $response->json('user'));
        $this->assertSame($tenant->id, $response->json('tenants.0.id'));
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'user_id' => $user->id, 'action' => 'auth.login']);

        $this->app['auth']->forgetGuards();
        $this->withToken($response->json('token'))
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('user.email', $user->email);
    }

    public function test_login_rejects_wrong_password_and_unknown_email_with_same_message(): void
    {
        $user = $this->userWithPassword();

        $wrongPassword = $this->postJson('/api/v1/login', ['email' => $user->email, 'password' => 'nope'])
            ->assertStatus(422)->assertJsonValidationErrors('email');
        $unknownEmail = $this->postJson('/api/v1/login', ['email' => 'ghost@example.test', 'password' => 'nope'])
            ->assertStatus(422)->assertJsonValidationErrors('email');

        // Kullanıcı numaralandırma (enumeration) engeli: iki durumda da aynı hata.
        $this->assertSame($wrongPassword->json('errors.email'), $unknownEmail->json('errors.email'));
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_login_validates_payload(): void
    {
        $this->postJson('/api/v1/login', [])->assertStatus(422)->assertJsonValidationErrors(['email', 'password']);
        $this->postJson('/api/v1/login', ['email' => 'not-an-email', 'password' => 'x'])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_login_is_rate_limited_per_email_after_repeated_failures(): void
    {
        $user = $this->userWithPassword('victim@example.test');
        $limit = 8; // AppServiceProvider: RateLimiter::for('login') -> perMinute(8)

        for ($i = 0; $i < $limit; $i++) {
            $this->postJson('/api/v1/login', ['email' => $user->email, 'password' => 'wrong-'.$i])->assertStatus(422);
        }

        // Brute-force: limit aşıldıktan sonra DOĞRU şifre bile 429 almalı.
        $this->postJson('/api/v1/login', ['email' => $user->email, 'password' => self::PASSWORD])
            ->assertStatus(429)
            ->assertJsonFragment(['message' => 'Çok fazla giriş denemesi. Lütfen bir dakika sonra tekrar deneyin.']);

        $this->assertDatabaseCount('personal_access_tokens', 0);

        // Limit e-posta+IP bazlıdır; başka bir hesap etkilenmemeli.
        $this->postJson('/api/v1/login', ['email' => 'someone-else@example.test', 'password' => 'x'])->assertStatus(422);
    }

    public function test_logout_revokes_the_token(): void
    {
        $tenant = $this->createTenant();
        $user = $this->userWithPassword();
        $user->tenants()->attach($tenant->id, ['title' => 'Owner']);
        $token = $this->postJson('/api/v1/login', ['email' => $user->email, 'password' => self::PASSWORD])->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->withHeader('X-Tenant-Id', (string) $tenant->id)
            ->postJson('/api/v1/logout')->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
    }

    // ------------------------------------------------------- unauthenticated

    public function test_protected_routes_require_authentication(): void
    {
        $this->getJson('/api/v1/me')->assertUnauthorized();
        $this->getJson('/api/v1/vehicles')->assertUnauthorized();
        $this->postJson('/api/v1/expenses', [])->assertUnauthorized();
        $this->getJson('/api/v1/admin/stats')->assertUnauthorized();
        $this->getJson('/api/v1/permissions')->assertUnauthorized();
    }

    // ------------------------------------------------------ suspended tenant

    public function test_suspended_tenant_members_are_locked_out(): void
    {
        $tenant = $this->createTenant(['suspended_at' => now()->subMinute()]);
        $owner = $this->createMember($tenant, 'owner');
        VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->getJson('/api/v1/vehicles')->assertForbidden()->assertJsonFragment(['message' => 'Tenant is suspended.']);
        $this->postJson('/api/v1/vehicles', ['plate' => '34 AAA 111', 'purchase_price' => 1])->assertForbidden();
        $this->getJson('/api/v1/dashboard')->assertForbidden();
        $this->assertDatabaseCount('vehicles', 1);
    }

    public function test_suspension_only_affects_that_tenant(): void
    {
        $suspended = $this->createTenant(['suspended_at' => now()]);
        $active = $this->createTenant();
        $user = $this->createMember($active, 'owner');
        $user->tenants()->attach($suspended->id, ['title' => 'Owner']);

        $this->actingAsMember($user, $active);
        $this->getJson('/api/v1/vehicles')->assertOk();

        $this->actingAsMember($user, $suspended);
        $this->getJson('/api/v1/vehicles')->assertForbidden();
    }

    public function test_super_admin_suspend_and_resume_flow(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $admin = UserFactory::new()->superAdmin()->create();

        $this->actingAsMember($admin, $tenant);
        $this->postJson("/api/v1/admin/tenants/{$tenant->id}/suspend")->assertOk();
        $this->assertNotNull(Tenant::query()->find($tenant->id)->suspended_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'platform.tenant_suspended']);

        $this->actingAsMember($owner, $tenant);
        $this->getJson('/api/v1/vehicles')->assertForbidden();

        // Süper admin askıdaki kiracıya erişmeye devam edebilir (destek/müdahale).
        $this->actingAsMember($admin, $tenant);
        $this->getJson('/api/v1/vehicles')->assertOk();
        $this->postJson("/api/v1/admin/tenants/{$tenant->id}/resume")->assertOk();

        $this->actingAsMember($owner, $tenant);
        $this->getJson('/api/v1/vehicles')->assertOk();
    }

    // -------------------------------------------------------- subscription

    /**
     * @return array<string, array{0: string, 1: int}>
     */
    public static function subscriptionStatuses(): array
    {
        return [
            'trialing' => ['trialing', 200],
            'active' => ['active', 200],
            'past_due' => ['past_due', 402],
            'cancelled' => ['cancelled', 402],
            'expired' => ['expired', 402],
        ];
    }

    #[DataProvider('subscriptionStatuses')]
    public function test_subscription_status_gates_tenant_access(string $status, int $expectedStatus): void
    {
        $tenant = $this->createTenant([], $status);
        $owner = $this->createMember($tenant, 'owner');
        $this->actingAsMember($owner, $tenant);

        $this->getJson('/api/v1/vehicles')->assertStatus($expectedStatus);
    }

    // ---------------------------------------------------------- super admin

    public function test_tenant_owners_and_staff_cannot_use_super_admin_routes(): void
    {
        $tenant = $this->createTenant();
        $other = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $allPermissions = $this->createMember($tenant, RbacBootstrapper::PERMISSIONS);

        foreach ([$owner, $allPermissions] as $user) {
            $this->actingAsMember($user, $tenant);

            $this->getJson('/api/v1/admin/stats')->assertForbidden();
            $this->getJson('/api/v1/admin/tenants')->assertForbidden();
            $this->postJson('/api/v1/admin/tenants', ['tenant_name' => 'X'])->assertForbidden();
            $this->postJson("/api/v1/admin/tenants/{$other->id}/suspend")->assertForbidden();
            $this->postJson("/api/v1/admin/tenants/{$other->id}/resume")->assertForbidden();
            $this->patchJson("/api/v1/admin/tenants/{$other->id}/registration-fee", ['paid' => true])->assertForbidden();
            $this->patchJson("/api/v1/admin/tenants/{$other->id}/subscription", ['status' => 'active'])->assertForbidden();
        }

        $this->assertNull(Tenant::query()->find($other->id)->suspended_at);
        $this->assertDatabaseCount('tenants', 2);
    }

    public function test_super_admin_can_read_platform_stats_and_list_tenants(): void
    {
        $this->createTenant();
        $this->createTenant(['suspended_at' => now()]);
        $admin = UserFactory::new()->superAdmin()->create();
        Sanctum::actingAs($admin, ['*']);

        $this->getJson('/api/v1/admin/stats')
            ->assertOk()
            ->assertJsonPath('tenants_total', 2)
            ->assertJsonPath('tenants_suspended', 1);

        $this->getJson('/api/v1/admin/tenants')->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_super_admin_provisions_tenant_and_new_owner_can_log_in(): void
    {
        $admin = UserFactory::new()->superAdmin()->create();
        Sanctum::actingAs($admin, ['*']);

        $this->postJson('/api/v1/admin/tenants', [
            'tenant_name' => 'Yeni Galeri',
            'name' => 'Yeni Sahip',
            'email' => 'sahip@yenigaleri.test',
            'password' => 'Str0ng-Passw0rd!x',
            'password_confirmation' => 'Str0ng-Passw0rd!x',
        ])->assertCreated();

        $this->assertDatabaseHas('tenants', ['name' => 'Yeni Galeri']);
        $this->assertDatabaseHas('subscriptions', ['status' => 'trialing']);

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/v1/login', ['email' => 'sahip@yenigaleri.test', 'password' => 'Str0ng-Passw0rd!x'])
            ->assertOk()
            ->assertJsonCount(1, 'tenants');
    }

    public function test_super_admin_provisioning_validates_password_and_unique_email(): void
    {
        $admin = UserFactory::new()->superAdmin()->create();
        Sanctum::actingAs($admin, ['*']);

        $this->postJson('/api/v1/admin/tenants', [
            'tenant_name' => 'Zayıf', 'name' => 'A', 'email' => 'weak@example.test',
            'password' => '123', 'password_confirmation' => '123',
        ])->assertStatus(422)->assertJsonValidationErrors('password');

        // Platform yöneticisinin e-postasına kiracı açılamaz.
        $this->postJson('/api/v1/admin/tenants', [
            'tenant_name' => 'Süper', 'name' => 'A', 'email' => $admin->email,
        ])->assertStatus(422)->assertJsonValidationErrors('email');

        $this->assertDatabaseMissing('tenants', ['name' => 'Zayıf']);
    }

    public function test_super_admin_bypasses_membership_and_permission_checks_on_tenant_routes(): void
    {
        $tenant = TenantFactory::new()->create();
        $admin = UserFactory::new()->superAdmin()->create();
        VehicleFactory::new()->forTenant($tenant)->create(['purchase_price' => 123456]);

        $this->actingAsMember($admin, $tenant);

        $this->getJson('/api/v1/vehicles')
            ->assertOk()
            ->assertJsonPath('data.0.purchase_price', '123456.00');
    }
}
