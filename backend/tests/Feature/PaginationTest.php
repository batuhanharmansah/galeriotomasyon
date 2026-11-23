<?php

namespace Tests\Feature;

use Database\Factories\ContactFactory;
use Database\Factories\EmployeeFactory;
use Database\Factories\ExpenseFactory;
use Database\Factories\FixedAssetFactory;
use Database\Factories\LoanFactory;
use Database\Factories\NegotiableInstrumentFactory;
use Database\Factories\PartnerFactory;
use Database\Factories\ProductFactory;
use Database\Factories\QuoteFactory;
use Database\Factories\VehicleFactory;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApiTestCase;

/**
 * Liste uçlarında ortak sayfalama sözleşmesi: ?per_page (varsayılan 25, 1–100) ve ?page.
 */
class PaginationTest extends ApiTestCase
{
    /**
     * @return array<string, array{0: string, 1: class-string}>
     */
    public static function listEndpoints(): array
    {
        return [
            'contacts' => ['/api/v1/contacts', ContactFactory::class],
            'vehicles' => ['/api/v1/vehicles', VehicleFactory::class],
            'expenses' => ['/api/v1/expenses', ExpenseFactory::class],
            'instruments' => ['/api/v1/instruments', NegotiableInstrumentFactory::class],
            'employees' => ['/api/v1/employees', EmployeeFactory::class],
            'products' => ['/api/v1/products', ProductFactory::class],
            'quotes' => ['/api/v1/quotes', QuoteFactory::class],
            'fixed assets' => ['/api/v1/fixed-assets', FixedAssetFactory::class],
            'partners' => ['/api/v1/partners', PartnerFactory::class],
            'loans' => ['/api/v1/loans', LoanFactory::class],
        ];
    }

    #[DataProvider('listEndpoints')]
    public function test_default_per_page_is_25_and_paginator_shape_is_preserved(string $uri, string $factory): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $factory::new()->forTenant($tenant)->count(27)->create();

        $this->actingAsMember($owner, $tenant);
        $res = $this->getJson($uri)->assertOk();

        $res->assertJsonStructure(['data', 'current_page', 'last_page', 'per_page', 'total', 'next_page_url', 'links']);
        $this->assertSame(25, $res->json('per_page'));
        $this->assertCount(25, $res->json('data'));
        $this->assertSame(27, $res->json('total'));
        $this->assertSame(2, $res->json('last_page'));
    }

    #[DataProvider('listEndpoints')]
    public function test_per_page_is_honoured_and_clamped_to_100(string $uri, string $factory): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $factory::new()->forTenant($tenant)->count(7)->create();

        $this->actingAsMember($owner, $tenant);

        $this->assertCount(3, $this->getJson($uri.'?per_page=3')->assertOk()->json('data'));
        $this->assertSame(100, $this->getJson($uri.'?per_page=5000')->assertOk()->json('per_page'));
        $this->assertSame(1, $this->getJson($uri.'?per_page=0')->assertOk()->json('per_page'));
        $this->assertSame(25, $this->getJson($uri.'?per_page=abc')->assertOk()->json('per_page'));
    }

    #[DataProvider('listEndpoints')]
    public function test_pages_do_not_overlap(string $uri, string $factory): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $factory::new()->forTenant($tenant)->count(7)->create();

        $this->actingAsMember($owner, $tenant);

        $seen = [];
        foreach ([1, 2, 3] as $page) {
            $ids = collect($this->getJson($uri.'?per_page=3&page='.$page)->assertOk()->json('data'))->pluck('id')->all();
            $seen = array_merge($seen, $ids);
        }

        $this->assertCount(7, $seen);
        $this->assertCount(7, array_unique($seen), 'Aynı kayıt birden fazla sayfada döndü.');
    }

    public function test_contact_search_matches_name_and_escapes_like_wildcards(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        ContactFactory::new()->forTenant($tenant)->create(['name' => 'Ahmet Yılmaz']);
        ContactFactory::new()->forTenant($tenant)->create(['name' => 'Mehmet Demir']);
        ContactFactory::new()->forTenant($tenant)->create(['name' => '100% Oto']);

        $this->actingAsMember($owner, $tenant);

        $names = collect($this->getJson('/api/v1/contacts?q=ahmet')->assertOk()->json('data'))->pluck('name')->all();
        $this->assertSame(['Ahmet Yılmaz'], $names);

        // `%` joker olarak yorumlanmamalı: yalnızca gerçek "%" içeren kayıt dönmeli.
        $names = collect($this->getJson('/api/v1/contacts?q='.urlencode('%'))->assertOk()->json('data'))->pluck('name')->all();
        $this->assertSame(['100% Oto'], $names);
    }

    public function test_vehicle_search_and_status_filter_are_combined_with_pagination(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        VehicleFactory::new()->forTenant($tenant)->count(4)->create(['status' => 'in_stock']);
        VehicleFactory::new()->forTenant($tenant)->count(2)->create(['status' => 'sold']);
        VehicleFactory::new()->forTenant($tenant)->create(['status' => 'in_stock', 'plate' => '06 ARAMA 99']);

        $this->actingAsMember($owner, $tenant);

        $res = $this->getJson('/api/v1/vehicles?status=in_stock&per_page=2')->assertOk();
        $this->assertSame(5, $res->json('total'));
        $this->assertCount(2, $res->json('data'));

        $found = $this->getJson('/api/v1/vehicles?q='.urlencode('ARAMA'))->assertOk();
        $this->assertSame(1, $found->json('total'));
    }

    public function test_search_is_tenant_scoped(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $owner = $this->createMember($tenantA, 'owner');
        ContactFactory::new()->forTenant($tenantA)->create(['name' => 'Ortak Ad A']);
        ContactFactory::new()->forTenant($tenantB)->create(['name' => 'Ortak Ad B']);

        $this->actingAsMember($owner, $tenantA);

        $names = collect($this->getJson('/api/v1/contacts?q='.urlencode('Ortak Ad'))->assertOk()->json('data'))->pluck('name')->all();
        $this->assertSame(['Ortak Ad A'], $names);
    }
}
