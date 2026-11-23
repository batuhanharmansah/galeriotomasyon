<?php

namespace Tests\Support;

use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use App\Services\RbacBootstrapper;
use Database\Factories\SubscriptionFactory;
use Database\Factories\TenantFactory;
use Database\Factories\UserFactory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Çok kiracılı (tenant) API testleri için ortak taban sınıf.
 *
 * - SQLite :memory: üzerinde her testte migrate edilir (RefreshDatabase).
 * - Kiracı, abonelik, rol ve kullanıcı kurulumunu yardımcı metotlarla yapar.
 * - Her istek `X-Tenant-Id` başlığıyla gönderilir (ResolveTenant middleware'i).
 */
abstract class ApiTestCase extends TestCase
{
    use RefreshDatabase;

    /** `financials.view` içermeyen, modülleri görüp yönetebilen özel yetki seti (finansal maskeleme testleri). */
    protected const NO_FINANCIALS = [
        'dashboard.view',
        'vehicles.view', 'vehicles.manage',
        'contacts.view', 'contacts.manage',
        'treasury.view', 'treasury.manage',
        'expenses.view', 'expenses.manage',
        'instruments.view', 'instruments.manage',
        'loans.view', 'loans.manage',
        'employees.view', 'employees.manage',
        'partners.view', 'partners.manage',
        'fixed_assets.view', 'fixed_assets.manage',
        'products.view', 'products.manage',
        'quotes.view', 'quotes.manage',
    ];

    protected function setUp(): void
    {
        parent::setUp();

        $this->forgetTenantContext();
    }

    /**
     * Her HTTP isteğinden önce kiracı / izin bağlamını sıfırlar. Production'da her istek
     * temiz bir PHP sürecinde çalışır; testlerde bağlam sızarsa route-model binding
     * sırası gibi hatalar maskelenir.
     */
    public function call($method, $uri, $parameters = [], $cookies = [], $files = [], $server = [], $content = null)
    {
        $this->forgetTenantContext();
        app(PermissionRegistrar::class)->setPermissionsTeamId(null);

        return parent::call($method, $uri, $parameters, $cookies, $files, $server, $content);
    }

    protected function createTenant(array $attributes = [], string $subscriptionStatus = 'trialing'): Tenant
    {
        /** @var Tenant $tenant */
        $tenant = TenantFactory::new()->create($attributes);

        $plan = Plan::query()->firstOrCreate(
            ['slug' => 'standard'],
            ['name' => 'Standard', 'price_monthly' => 1000, 'trial_days' => 14, 'max_users' => 10, 'is_active' => true],
        );

        SubscriptionFactory::new()->create([
            'tenant_id' => $tenant->id,
            'plan_id' => $plan->id,
            'status' => $subscriptionStatus,
        ]);

        RbacBootstrapper::ensureRolesForTenant($tenant->id);

        return $tenant;
    }

    /**
     * Kiracıya üye kullanıcı oluşturur.
     *
     * @param  string|list<string>  $access  'owner' | 'staff' | doğrudan verilecek izin listesi
     */
    protected function createMember(Tenant $tenant, string|array $access = 'owner', array $userAttributes = []): User
    {
        /** @var User $user */
        $user = UserFactory::new()->create($userAttributes);
        $user->tenants()->attach($tenant->id, ['title' => is_string($access) ? ucfirst($access) : 'Custom']);

        app(PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);

        if (is_string($access)) {
            $user->assignRole($access);
        } else {
            $user->givePermissionTo($access);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $user->fresh();
    }

    /**
     * Kullanıcıyı Sanctum ile oturum açmış sayar ve tenant başlığını ekler.
     * Her çağrıda taze bir kullanıcı örneği kullanılır (Spatie ilişki önbelleği sızmasın diye).
     */
    protected function actingAsMember(User $user, Tenant $tenant): static
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        Sanctum::actingAs($user->fresh(), ['*']);
        $this->withHeader('X-Tenant-Id', (string) $tenant->id);

        return $this;
    }

    /**
     * Önceki isteğin bıraktığı `current_tenant` bağlamını temizler; böylece doğrulama
     * sorguları BelongsToTenant global scope'una takılmaz.
     */
    protected function forgetTenantContext(): void
    {
        app()->forgetInstance('current_tenant');
    }

    /** Tutarı (decimal string/float) güvenle float'a çevirip kuruş hassasiyetinde karşılaştırmak için. */
    protected function assertMoney(float|int $expected, mixed $actual, string $message = ''): void
    {
        $this->assertEqualsWithDelta((float) $expected, (float) $actual, 0.001, $message);
    }

    protected function treasuryBalance(int $accountId): float
    {
        return (float) DB::table('treasury_accounts')->where('id', $accountId)->value('current_balance');
    }
}
