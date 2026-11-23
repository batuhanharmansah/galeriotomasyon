<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Contact;
use App\Models\ContactMovement;
use App\Models\Employee;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\Loan;
use App\Models\LoanInstallment;
use App\Models\NegotiableInstrument;
use App\Models\Partner;
use App\Models\PayrollPayment;
use App\Models\Tenant;
use App\Models\TreasuryAccount;
use App\Models\TreasuryMovement;
use App\Models\TreasuryTransfer;
use App\Models\User;
use App\Models\Vehicle;
use App\Services\RbacBootstrapper;
use App\Services\TenantProvisioningService;
use App\Services\VehicleSaleService;
use App\Support\TenantContext;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Harmansah Galerisi için uçtan uca demo verisi.
 *
 * - Idempotent: defalarca çalıştırılabilir; mevcut tenant varsa yeniden kullanır
 *   ve kayıtları kendi "seed etiketi" ile arar/günceller.
 * - Her modül için gerçek hayatta karşılaşılabilecek tüm durumlar seed edilir:
 *   stokta/satıldı, yaklaşan muayene, vadesi geçmiş taksit, karşılıksız çek,
 *   borçlu/alacaklı cari, pasif banka hesabı vs.
 */
class HarmansahDemoSeeder extends Seeder
{
    private const TENANT_NAME = 'Harmansah Galerisi';
    private const OWNER_EMAIL = 'owner@harmansah.test';
    private const OWNER_PASSWORD = 'Harmansah123';
    private const STAFF_EMAIL = 'staff@harmansah.test';
    private const STAFF_PASSWORD = 'Harmansah123';
    private const SEED_TAG = '[demo]';

    public function run(): void
    {
        if (app()->environment('production')) {
            throw new \RuntimeException(
                'HarmansahDemoSeeder production ortamında çalıştırılamaz. '.
                'SEED_HARMANSAH_DEMO yalnızca local/staging için kullanılmalıdır.',
            );
        }

        RbacBootstrapper::syncGlobalPermissions();

        $tenant = $this->ensureTenant();
        TenantContext::set($tenant);
        app(PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);

        $this->ensureStaffUser($tenant);

        $accounts = $this->seedTreasuryAccounts();
        $this->seedTreasuryTransfers($accounts);

        $contacts = $this->seedContacts();
        $this->seedContactMovements($contacts);

        $categories = $this->seedExpenseCategories();
        $vehicles = $this->seedVehicles();
        $this->seedVehiclePurchaseMovements($vehicles, $accounts, $contacts);
        $this->seedExpensesForVehicles($vehicles, $categories, $accounts, $contacts);
        $this->seedOverheadExpenses($categories, $accounts, $contacts);
        $this->recordVehicleSales($vehicles, $accounts, $contacts);

        $this->seedNegotiableInstruments($contacts);
        $this->seedLoans();

        $this->seedEmployees($accounts);
        $this->seedPartners();

        TenantContext::set(null);

        $this->command?->info(sprintf(
            'Harmansah demo verisi hazır. Giriş: %s / %s  |  Personel: %s / %s',
            self::OWNER_EMAIL,
            self::OWNER_PASSWORD,
            self::STAFF_EMAIL,
            self::STAFF_PASSWORD,
        ));
    }

    // ---------------------------------------------------------------------
    // Tenant & kullanıcılar
    // ---------------------------------------------------------------------

    private function ensureTenant(): Tenant
    {
        $existing = User::query()->where('email', self::OWNER_EMAIL)->first();
        if ($existing) {
            /** @var Tenant|null $tenant */
            $tenant = $existing->tenants()->first();
            if ($tenant instanceof Tenant) {
                return $tenant;
            }
        }

        /** @var TenantProvisioningService $provisioner */
        $provisioner = app(TenantProvisioningService::class);
        $owner = $provisioner->registerTenantWithOwner(
            self::TENANT_NAME,
            'Batuhan Harmansah',
            self::OWNER_EMAIL,
            self::OWNER_PASSWORD,
        );

        return $owner->tenants()->firstOrFail();
    }

    private function ensureStaffUser(Tenant $tenant): User
    {
        $user = User::query()->updateOrCreate(
            ['email' => self::STAFF_EMAIL],
            [
                'name' => 'Mehmet Personel',
                'password' => Hash::make(self::STAFF_PASSWORD),
                'is_super_admin' => false,
            ],
        );

        if (! $user->tenants()->where('tenants.id', $tenant->id)->exists()) {
            $user->tenants()->attach($tenant->id, ['title' => 'Staff']);
        }

        app(PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);
        $staffRole = Role::query()
            ->where('name', 'staff')
            ->where('tenant_id', $tenant->id)
            ->first();
        if ($staffRole && ! $user->hasRole($staffRole)) {
            $user->assignRole($staffRole);
        }

        return $user;
    }

    // ---------------------------------------------------------------------
    // Kasa
    // ---------------------------------------------------------------------

    /**
     * @return array<string, TreasuryAccount>
     */
    private function seedTreasuryAccounts(): array
    {
        $definitions = [
            'cash' => [
                'type' => 'cash',
                'name' => 'Galeri Kasası',
                'iban' => null,
                'bank_name' => null,
                'opening' => 45000.00,
                'is_active' => true,
            ],
            'garanti' => [
                'type' => 'bank',
                'name' => 'Garanti Ticari',
                'iban' => 'TR62 0006 2000 0000 0001 2345 67',
                'bank_name' => 'Garanti BBVA',
                'opening' => 180000.00,
                'is_active' => true,
            ],
            'isbank' => [
                'type' => 'bank',
                'name' => 'İş Bankası Vadesiz',
                'iban' => 'TR33 0006 4000 0011 2222 3333 44',
                'bank_name' => 'Türkiye İş Bankası',
                'opening' => 0.00,
                'is_active' => true,
            ],
            'legacy' => [
                'type' => 'bank',
                'name' => 'Eski QNB Hesabı (kapalı)',
                'iban' => 'TR10 0011 1000 0000 0009 9988 77',
                'bank_name' => 'QNB Finansbank',
                'opening' => 0.00,
                'is_active' => false,
            ],
        ];

        $out = [];
        foreach ($definitions as $key => $d) {
            $account = TreasuryAccount::query()->updateOrCreate(
                ['name' => $d['name']],
                [
                    'type' => $d['type'],
                    'iban' => $d['iban'],
                    'bank_name' => $d['bank_name'],
                    'current_balance' => $d['opening'],
                    'is_active' => $d['is_active'],
                ],
            );

            if ((float) $d['opening'] > 0 && ! $account->movements()->where('description', self::SEED_TAG.' Açılış bakiyesi')->exists()) {
                TreasuryMovement::query()->create([
                    'treasury_account_id' => $account->id,
                    'occurred_at' => Carbon::now()->subDays(90),
                    'direction' => 'in',
                    'amount' => $d['opening'],
                    'description' => self::SEED_TAG.' Açılış bakiyesi',
                ]);
            }

            $out[$key] = $account;
        }

        return $out;
    }

    /**
     * @param  array<string, TreasuryAccount>  $accounts
     */
    private function seedTreasuryTransfers(array $accounts): void
    {
        if (TreasuryTransfer::query()->where('note', 'like', self::SEED_TAG.'%')->exists()) {
            return;
        }

        $amount = 25000.00;
        TreasuryTransfer::query()->create([
            'from_account_id' => $accounts['garanti']->id,
            'to_account_id' => $accounts['cash']->id,
            'amount' => $amount,
            'occurred_at' => Carbon::now()->subDays(20),
            'note' => self::SEED_TAG.' Kasa için çekim',
        ]);

        TreasuryMovement::query()->create([
            'treasury_account_id' => $accounts['garanti']->id,
            'occurred_at' => Carbon::now()->subDays(20),
            'direction' => 'out',
            'amount' => $amount,
            'description' => self::SEED_TAG.' Transfer: Kasa için çekim',
        ]);
        TreasuryMovement::query()->create([
            'treasury_account_id' => $accounts['cash']->id,
            'occurred_at' => Carbon::now()->subDays(20),
            'direction' => 'in',
            'amount' => $amount,
            'description' => self::SEED_TAG.' Transfer: Garanti→Kasa',
        ]);
        $accounts['garanti']->decrement('current_balance', $amount);
        $accounts['cash']->increment('current_balance', $amount);
    }

    // ---------------------------------------------------------------------
    // Cari (Müşteri / Tedarikçi)
    // ---------------------------------------------------------------------

    /**
     * @return array<string, Contact>
     */
    private function seedContacts(): array
    {
        $defs = [
            'customer_payable' => [
                'type' => 'customer',
                'name' => 'Ahmet Yıldırım',
                'phone' => '+90 532 111 22 33',
                'email' => 'ahmet.yildirim@example.com',
                'tax_id' => '12345678901',
                'notes' => 'VIP müşteri, taksitli alım yapıyor',
            ],
            'customer_paid' => [
                'type' => 'customer',
                'name' => 'Ayşe Demir',
                'phone' => '+90 533 222 33 44',
                'email' => 'ayse.demir@example.com',
                'tax_id' => '23456789012',
                'notes' => 'Peşin ödeme',
            ],
            'customer_dormant' => [
                'type' => 'customer',
                'name' => 'Uğur Lojistik A.Ş.',
                'phone' => '+90 212 500 10 20',
                'email' => 'info@ugurlojistik.example',
                'tax_id' => '1234567890',
                'notes' => 'Filo müşterisi',
            ],
            'supplier_owed' => [
                'type' => 'supplier',
                'name' => 'Yıldız Oto Ticaret',
                'phone' => '+90 216 600 70 80',
                'email' => 'muhasebe@yildizoto.example',
                'tax_id' => '9876543210',
                'notes' => 'Ana tedarikçi, 30 gün vade',
            ],
            'supplier_balanced' => [
                'type' => 'supplier',
                'name' => 'Bosch Servis',
                'phone' => '+90 216 700 80 90',
                'email' => null,
                'tax_id' => '5544332211',
                'notes' => 'Bakım-onarım tedarikçisi',
            ],
            'supplier_prepaid' => [
                'type' => 'supplier',
                'name' => 'Kasko Sigorta Acentesi',
                'phone' => '+90 212 333 44 55',
                'email' => 'destek@kaskosigorta.example',
                'tax_id' => null,
                'notes' => 'Sigorta acentesi',
            ],
            'expeditor' => [
                'type' => 'other',
                'name' => 'Noter & Ruhsat (Kadıköy)',
                'phone' => '+90 216 400 50 60',
                'email' => null,
                'tax_id' => null,
                'notes' => 'Evrak & tescil işleri',
            ],
        ];

        $out = [];
        foreach ($defs as $key => $d) {
            $contact = Contact::query()->updateOrCreate(
                ['name' => $d['name']],
                [
                    'type' => $d['type'],
                    'phone' => $d['phone'],
                    'email' => $d['email'],
                    'tax_id' => $d['tax_id'],
                    'notes' => $d['notes'],
                ],
            );
            $out[$key] = $contact;
        }

        return $out;
    }

    /**
     * @param  array<string, Contact>  $contacts
     */
    private function seedContactMovements(array $contacts): void
    {
        $rows = [
            [
                'contact' => $contacts['customer_payable'],
                'entries' => [
                    ['days' => -40, 'entry_type' => 'sale', 'amount' => 450000, 'desc' => 'Araç satışı: 34 ABC 123'],
                    ['days' => -30, 'entry_type' => 'payment', 'amount' => -150000, 'desc' => 'Peşinat tahsilatı'],
                    ['days' => -10, 'entry_type' => 'payment', 'amount' => -100000, 'desc' => 'Ara ödeme'],
                ],
                // Kalan bakiye: 200.000 (alacak)
                'final_balance' => 200000,
            ],
            [
                'contact' => $contacts['customer_paid'],
                'entries' => [
                    ['days' => -20, 'entry_type' => 'sale', 'amount' => 325000, 'desc' => 'Araç satışı: 34 DEF 456'],
                    ['days' => -20, 'entry_type' => 'payment', 'amount' => -325000, 'desc' => 'Peşin ödeme'],
                ],
                'final_balance' => 0,
            ],
            [
                'contact' => $contacts['customer_dormant'],
                'entries' => [],
                'final_balance' => 0,
            ],
            [
                'contact' => $contacts['supplier_owed'],
                'entries' => [
                    ['days' => -60, 'entry_type' => 'purchase', 'amount' => 850000, 'desc' => 'Araç alımı (2 adet)'],
                    ['days' => -30, 'entry_type' => 'payment', 'amount' => -400000, 'desc' => 'Ara ödeme'],
                ],
                'final_balance' => -450000,
            ],
            [
                'contact' => $contacts['supplier_balanced'],
                'entries' => [
                    ['days' => -15, 'entry_type' => 'expense', 'amount' => 12500, 'desc' => 'Motor revizyonu'],
                    ['days' => -14, 'entry_type' => 'payment', 'amount' => -12500, 'desc' => 'Fatura ödemesi'],
                ],
                'final_balance' => 0,
            ],
            [
                'contact' => $contacts['supplier_prepaid'],
                'entries' => [
                    ['days' => -5, 'entry_type' => 'payment', 'amount' => -15000, 'desc' => 'Ön ödeme (poliçe avans)'],
                ],
                'final_balance' => 15000,
            ],
            [
                'contact' => $contacts['expeditor'],
                'entries' => [
                    ['days' => -7, 'entry_type' => 'expense', 'amount' => 3500, 'desc' => 'Noter devir masrafı'],
                    ['days' => -7, 'entry_type' => 'payment', 'amount' => -3500, 'desc' => 'Peşin ödeme'],
                ],
                'final_balance' => 0,
            ],
        ];

        foreach ($rows as $row) {
            /** @var Contact $contact */
            $contact = $row['contact'];

            $already = ContactMovement::query()
                ->where('contact_id', $contact->id)
                ->where('description', 'like', self::SEED_TAG.'%')
                ->exists();
            if ($already || empty($row['entries'])) {
                $contact->forceFill(['balance' => $row['final_balance']])->save();

                continue;
            }

            foreach ($row['entries'] as $e) {
                ContactMovement::query()->create([
                    'contact_id' => $contact->id,
                    'occurred_at' => Carbon::now()->addDays($e['days']),
                    'entry_type' => $e['entry_type'],
                    'amount' => $e['amount'],
                    'description' => self::SEED_TAG.' '.$e['desc'],
                ]);
            }

            $contact->forceFill(['balance' => $row['final_balance']])->save();
        }
    }

    // ---------------------------------------------------------------------
    // Gider kategorileri
    // ---------------------------------------------------------------------

    /**
     * @return array<string, ExpenseCategory>
     */
    private function seedExpenseCategories(): array
    {
        $names = [
            'fuel' => 'Yakıt',
            'repair' => 'Tamir & Bakım',
            'detailing' => 'Detaylı Temizlik',
            'insurance' => 'Sigorta',
            'inspection' => 'Muayene',
            'notary' => 'Noter & Tescil',
            'rent' => 'Kira',
            'utilities' => 'Elektrik / Su / İnternet',
            'marketing' => 'Reklam & Pazarlama',
            'office' => 'Ofis Giderleri',
        ];

        $out = [];
        foreach ($names as $key => $name) {
            $out[$key] = ExpenseCategory::query()->firstOrCreate(['name' => $name]);
        }

        return $out;
    }

    // ---------------------------------------------------------------------
    // Araçlar
    // ---------------------------------------------------------------------

    /**
     * @return array<string, Vehicle>
     */
    private function seedVehicles(): array
    {
        $today = Carbon::today();

        $defs = [
            // Stokta — evrakları günceldir
            'stock_fresh' => [
                'plate' => '34 ABC 101',
                'vin' => 'WVWZZZ1JZ3W000101',
                'km' => 42000,
                'purchase_price' => 880000,
                'purchased_at' => Carbon::now()->subDays(45),
                'purchase_invoice_no' => 'GIR-2026-0001',
                'notes' => 'Volkswagen Passat 1.6 TDI 2020',
                'traffic_insurance_company' => 'Axa Sigorta',
                'traffic_insurance_policy_no' => 'TRF-9001',
                'traffic_insurance_starts_on' => $today->copy()->subMonths(2),
                'traffic_insurance_ends_on' => $today->copy()->addMonths(10),
                'casco_company' => 'Axa Sigorta',
                'casco_policy_no' => 'KSK-9001',
                'casco_starts_on' => $today->copy()->subMonths(2),
                'casco_ends_on' => $today->copy()->addMonths(10),
                'inspection_valid_until' => $today->copy()->addMonths(11),
                'motor_vehicle_tax_due_on' => $today->copy()->addMonths(2),
            ],
            // Stokta — muayene / trafik sigortası yaklaşıyor (hatırlatıcı senaryosu)
            'stock_due_soon' => [
                'plate' => '34 ABC 202',
                'vin' => 'WDB2110261B123456',
                'km' => 78000,
                'purchase_price' => 1250000,
                'purchased_at' => Carbon::now()->subDays(20),
                'purchase_invoice_no' => 'GIR-2026-0002',
                'notes' => 'Mercedes E200 2019 – evrak yenilemeleri yaklaşıyor',
                'traffic_insurance_company' => 'Allianz',
                'traffic_insurance_policy_no' => 'TRF-9002',
                'traffic_insurance_starts_on' => $today->copy()->subMonths(11),
                'traffic_insurance_ends_on' => $today->copy()->addDays(10),
                'casco_company' => 'Allianz',
                'casco_policy_no' => 'KSK-9002',
                'casco_starts_on' => $today->copy()->subMonths(11),
                'casco_ends_on' => $today->copy()->addDays(25),
                'inspection_valid_until' => $today->copy()->addDays(15),
                'motor_vehicle_tax_due_on' => $today->copy()->addDays(5),
            ],
            // Stokta — evrakları eksik / expired
            'stock_expired' => [
                'plate' => '06 DEF 303',
                'vin' => '1HGCM82633A004352',
                'km' => 132000,
                'purchase_price' => 520000,
                'purchased_at' => Carbon::now()->subDays(90),
                'purchase_invoice_no' => 'GIR-2026-0003',
                'notes' => 'Honda Civic 2016 – trafik sigortası süresi dolmuş',
                'traffic_insurance_company' => 'HDI',
                'traffic_insurance_policy_no' => 'TRF-8800',
                'traffic_insurance_starts_on' => $today->copy()->subMonths(14),
                'traffic_insurance_ends_on' => $today->copy()->subMonths(2),
                'casco_company' => null,
                'casco_policy_no' => null,
                'casco_starts_on' => null,
                'casco_ends_on' => null,
                'inspection_valid_until' => $today->copy()->subDays(10),
                'motor_vehicle_tax_due_on' => $today->copy()->subDays(3),
            ],
            // Stokta — az önce geldi, sigorta henüz yapılmadı
            'stock_no_docs' => [
                'plate' => '35 GHI 404',
                'vin' => 'KMHDN45D33U123123',
                'km' => 28000,
                'purchase_price' => 720000,
                'purchased_at' => Carbon::now()->subDays(2),
                'purchase_invoice_no' => 'GIR-2026-0004',
                'notes' => 'Hyundai i20 1.4 2022 – evrakları yeni alınacak',
                'traffic_insurance_company' => null,
                'traffic_insurance_policy_no' => null,
                'traffic_insurance_starts_on' => null,
                'traffic_insurance_ends_on' => null,
                'casco_company' => null,
                'casco_policy_no' => null,
                'casco_starts_on' => null,
                'casco_ends_on' => null,
                'inspection_valid_until' => null,
                'motor_vehicle_tax_due_on' => null,
            ],
            // Satılacak — peşin/banka ile (VehicleSaleService üzerinden satışa işlenecek)
            'to_sell_cash' => [
                'plate' => '34 JKL 505',
                'vin' => 'JH4DA9380PS000505',
                'km' => 65000,
                'purchase_price' => 560000,
                'purchased_at' => Carbon::now()->subDays(60),
                'purchase_invoice_no' => 'GIR-2026-0005',
                'notes' => 'Renault Megane 2018',
                'traffic_insurance_company' => 'Anadolu Sigorta',
                'traffic_insurance_policy_no' => 'TRF-9050',
                'traffic_insurance_starts_on' => $today->copy()->subMonths(3),
                'traffic_insurance_ends_on' => $today->copy()->addMonths(9),
                'casco_company' => 'Anadolu Sigorta',
                'casco_policy_no' => 'KSK-9050',
                'casco_starts_on' => $today->copy()->subMonths(3),
                'casco_ends_on' => $today->copy()->addMonths(9),
                'inspection_valid_until' => $today->copy()->addMonths(18),
                'motor_vehicle_tax_due_on' => $today->copy()->addMonths(3),
            ],
            // Satılacak — kredili (müşteri cari üstünden)
            'to_sell_credit' => [
                'plate' => '34 MNO 606',
                'vin' => 'ZAR93200006060606',
                'km' => 89000,
                'purchase_price' => 390000,
                'purchased_at' => Carbon::now()->subDays(50),
                'purchase_invoice_no' => 'GIR-2026-0006',
                'notes' => 'Fiat Egea 2019 — müşteriye taksitli satılacak',
                'traffic_insurance_company' => 'Axa Sigorta',
                'traffic_insurance_policy_no' => 'TRF-9060',
                'traffic_insurance_starts_on' => $today->copy()->subMonths(4),
                'traffic_insurance_ends_on' => $today->copy()->addMonths(8),
                'casco_company' => null,
                'casco_policy_no' => null,
                'casco_starts_on' => null,
                'casco_ends_on' => null,
                'inspection_valid_until' => $today->copy()->addMonths(15),
                'motor_vehicle_tax_due_on' => $today->copy()->addMonths(5),
            ],
            // Rezerve — müşteriye söz verildi ama henüz satış kaydı yok
            'reserved' => [
                'plate' => '34 PQR 707',
                'vin' => 'ZFA31200007070707',
                'km' => 51000,
                'purchase_price' => 640000,
                'purchased_at' => Carbon::now()->subDays(35),
                'purchase_invoice_no' => 'GIR-2026-0007',
                'notes' => 'Opel Corsa 2021 — müşteriye kapora alındı',
                'traffic_insurance_company' => 'Mapfre',
                'traffic_insurance_policy_no' => 'TRF-9070',
                'traffic_insurance_starts_on' => $today->copy()->subMonths(1),
                'traffic_insurance_ends_on' => $today->copy()->addMonths(11),
                'casco_company' => 'Mapfre',
                'casco_policy_no' => 'KSK-9070',
                'casco_starts_on' => $today->copy()->subMonths(1),
                'casco_ends_on' => $today->copy()->addMonths(11),
                'inspection_valid_until' => $today->copy()->addMonths(20),
                'motor_vehicle_tax_due_on' => $today->copy()->addMonths(4),
            ],
        ];

        $out = [];
        foreach ($defs as $key => $d) {
            $vehicle = Vehicle::query()->where('plate', $d['plate'])->first();
            if ($vehicle) {
                // Var olan kayıtta satış alanlarına dokunma — idempotency:
                // ilk çalıştırmadaki satışlar korunsun.
                $vehicle->fill($d)->save();
            } else {
                $vehicle = Vehicle::query()->create(array_merge($d, [
                    'status' => 'in_stock',
                    'sale_price' => null,
                    'sale_invoice_no' => null,
                    'sold_at' => null,
                ]));
            }
            $out[$key] = $vehicle;
        }

        return $out;
    }

    /**
     * @param  array<string, Vehicle>  $vehicles
     * @param  array<string, TreasuryAccount>  $accounts
     * @param  array<string, Contact>  $contacts
     */
    private function seedVehiclePurchaseMovements(array $vehicles, array $accounts, array $contacts): void
    {
        $pairs = [
            ['vehicle' => $vehicles['stock_fresh'], 'account' => $accounts['garanti']],
            ['vehicle' => $vehicles['stock_due_soon'], 'account' => $accounts['garanti']],
            ['vehicle' => $vehicles['stock_expired'], 'account' => $accounts['isbank']],
            ['vehicle' => $vehicles['to_sell_cash'], 'account' => $accounts['garanti']],
        ];

        foreach ($pairs as $pair) {
            /** @var Vehicle $v */
            $v = $pair['vehicle'];
            /** @var TreasuryAccount $a */
            $a = $pair['account'];
            $desc = sprintf('%s Araç alımı ödemesi — %s', self::SEED_TAG, $v->plate);

            if (TreasuryMovement::query()->where('description', $desc)->exists()) {
                continue;
            }

            TreasuryMovement::query()->create([
                'treasury_account_id' => $a->id,
                'occurred_at' => $v->purchased_at,
                'direction' => 'out',
                'amount' => $v->purchase_price,
                'description' => $desc,
                'reference_type' => Vehicle::class,
                'reference_id' => $v->id,
            ]);
            $a->decrement('current_balance', (float) $v->purchase_price);
        }

        // Tedarikçiden alım → cari hareketi (supplier_owed zaten toplamı yansıtıyor)
        $supplierDesc = self::SEED_TAG.' Araç alımı cari yansıması — stock_expired';
        if (! ContactMovement::query()->where('description', $supplierDesc)->exists()) {
            // not: genel toplam seedContactMovements içinde verildi; buradaki ek bir iz kaydıdır.
            ContactMovement::query()->create([
                'contact_id' => $contacts['supplier_owed']->id,
                'occurred_at' => $vehicles['stock_expired']->purchased_at,
                'entry_type' => 'note',
                'amount' => 0,
                'description' => $supplierDesc,
            ]);
        }
    }

    /**
     * @param  array<string, Vehicle>  $vehicles
     * @param  array<string, ExpenseCategory>  $categories
     * @param  array<string, TreasuryAccount>  $accounts
     * @param  array<string, Contact>  $contacts
     */
    private function seedExpensesForVehicles(array $vehicles, array $categories, array $accounts, array $contacts): void
    {
        $rows = [
            [
                'vehicle' => $vehicles['stock_fresh'], 'category' => $categories['detailing'],
                'amount' => 2500, 'days' => -20, 'account' => $accounts['cash'], 'contact' => null,
                'desc' => 'Dış/iç detay temizlik',
            ],
            [
                'vehicle' => $vehicles['stock_due_soon'], 'category' => $categories['repair'],
                'amount' => 12500, 'days' => -15, 'account' => $accounts['garanti'], 'contact' => $contacts['supplier_balanced'],
                'desc' => 'Motor revizyonu',
            ],
            [
                'vehicle' => $vehicles['stock_due_soon'], 'category' => $categories['insurance'],
                'amount' => 4800, 'days' => -10, 'account' => $accounts['garanti'], 'contact' => $contacts['supplier_prepaid'],
                'desc' => 'Trafik sigortası yenileme',
            ],
            [
                'vehicle' => $vehicles['stock_expired'], 'category' => $categories['inspection'],
                'amount' => 1400, 'days' => -25, 'account' => $accounts['cash'], 'contact' => null,
                'desc' => 'Muayene',
            ],
            [
                'vehicle' => $vehicles['to_sell_cash'], 'category' => $categories['detailing'],
                'amount' => 1800, 'days' => -5, 'account' => $accounts['cash'], 'contact' => null,
                'desc' => 'Hazırlık (temizlik/cila)',
            ],
            [
                'vehicle' => $vehicles['to_sell_credit'], 'category' => $categories['repair'],
                'amount' => 3200, 'days' => -8, 'account' => $accounts['cash'], 'contact' => $contacts['supplier_balanced'],
                'desc' => 'Fren balata & disk',
            ],
        ];

        foreach ($rows as $r) {
            $tag = sprintf('%s V-%s #%s', self::SEED_TAG, $r['vehicle']->plate, $r['desc']);
            if (Expense::query()->where('description', $tag)->exists()) {
                continue;
            }

            Expense::query()->create([
                'vehicle_id' => $r['vehicle']->id,
                'expense_category_id' => $r['category']->id,
                'treasury_account_id' => $r['account']?->id,
                'contact_id' => $r['contact']?->id,
                'amount' => $r['amount'],
                'occurred_at' => Carbon::now()->addDays($r['days']),
                'description' => $tag,
            ]);

            if ($r['account']) {
                TreasuryMovement::query()->create([
                    'treasury_account_id' => $r['account']->id,
                    'occurred_at' => Carbon::now()->addDays($r['days']),
                    'direction' => 'out',
                    'amount' => $r['amount'],
                    'description' => sprintf('%s Gider — %s (%s)', self::SEED_TAG, $r['desc'], $r['vehicle']->plate),
                ]);
                $r['account']->decrement('current_balance', (float) $r['amount']);
            }
        }
    }

    /**
     * @param  array<string, ExpenseCategory>  $categories
     * @param  array<string, TreasuryAccount>  $accounts
     * @param  array<string, Contact>  $contacts
     */
    private function seedOverheadExpenses(array $categories, array $accounts, array $contacts): void
    {
        $rows = [
            [
                'cat' => $categories['rent'], 'amount' => 35000, 'days' => -30,
                'account' => $accounts['garanti'], 'desc' => 'Galeri kirası (geçen ay)',
            ],
            [
                'cat' => $categories['utilities'], 'amount' => 4800, 'days' => -22,
                'account' => $accounts['garanti'], 'desc' => 'Elektrik faturası',
            ],
            [
                'cat' => $categories['utilities'], 'amount' => 1200, 'days' => -22,
                'account' => $accounts['cash'], 'desc' => 'İnternet & telefon',
            ],
            [
                'cat' => $categories['marketing'], 'amount' => 7500, 'days' => -12,
                'account' => $accounts['garanti'], 'desc' => 'Sahibinden ilan paketi',
            ],
            [
                'cat' => $categories['office'], 'amount' => 950, 'days' => -3,
                'account' => $accounts['cash'], 'desc' => 'Kırtasiye',
            ],
            [
                'cat' => $categories['notary'], 'amount' => 3500, 'days' => -7,
                'account' => $accounts['cash'], 'contact' => $contacts['expeditor'],
                'desc' => 'Devir masrafı',
            ],
        ];

        foreach ($rows as $r) {
            $tag = sprintf('%s OH #%s', self::SEED_TAG, $r['desc']);
            if (Expense::query()->where('description', $tag)->exists()) {
                continue;
            }

            Expense::query()->create([
                'vehicle_id' => null,
                'expense_category_id' => $r['cat']->id,
                'treasury_account_id' => $r['account']->id,
                'contact_id' => $r['contact']->id ?? null,
                'amount' => $r['amount'],
                'occurred_at' => Carbon::now()->addDays($r['days']),
                'description' => $tag,
            ]);

            TreasuryMovement::query()->create([
                'treasury_account_id' => $r['account']->id,
                'occurred_at' => Carbon::now()->addDays($r['days']),
                'direction' => 'out',
                'amount' => $r['amount'],
                'description' => sprintf('%s Gider — %s', self::SEED_TAG, $r['desc']),
            ]);
            $r['account']->decrement('current_balance', (float) $r['amount']);
        }
    }

    // ---------------------------------------------------------------------
    // Araç Satışları
    // ---------------------------------------------------------------------

    /**
     * @param  array<string, Vehicle>  $vehicles
     * @param  array<string, TreasuryAccount>  $accounts
     * @param  array<string, Contact>  $contacts
     */
    private function recordVehicleSales(array $vehicles, array $accounts, array $contacts): void
    {
        /** @var VehicleSaleService $service */
        $service = app(VehicleSaleService::class);

        // 1) Peşin satış — banka hesabına tahsilat
        $cashSale = $vehicles['to_sell_cash']->fresh();
        if ($cashSale && $cashSale->status === 'in_stock' && ! $cashSale->sale()->exists()) {
            $service->record($cashSale, [
                'contact_id' => $contacts['customer_paid']->id,
                'treasury_account_id' => $accounts['garanti']->id,
                'sale_price' => 685000,
                'sale_invoice_no' => 'SAT-2026-0001',
                'sold_at' => Carbon::now()->subDays(3),
                'payment_method' => 'bank_transfer',
                'notes' => self::SEED_TAG.' Peşin banka havalesi',
            ]);
        }

        // 2) Kredili/vadeli satış — müşteri carisine yazılır, kasa hareketi yok
        $creditSale = $vehicles['to_sell_credit']->fresh();
        if ($creditSale && $creditSale->status === 'in_stock' && ! $creditSale->sale()->exists()) {
            $service->record($creditSale, [
                'contact_id' => $contacts['customer_payable']->id,
                'treasury_account_id' => null,
                'sale_price' => 465000,
                'sale_invoice_no' => 'SAT-2026-0002',
                'sold_at' => Carbon::now()->subDays(1),
                'payment_method' => 'credit',
                'notes' => self::SEED_TAG.' Müşteri taksitli ödeyecek',
            ]);
        }
    }

    // ---------------------------------------------------------------------
    // Çek / Senet
    // ---------------------------------------------------------------------

    /**
     * @param  array<string, Contact>  $contacts
     */
    private function seedNegotiableInstruments(array $contacts): void
    {
        $today = Carbon::today();

        $rows = [
            // Müşteriden alınan çek — vade yaklaşıyor
            [
                'direction' => 'received', 'instrument_type' => 'check',
                'party_name' => $contacts['customer_payable']->name,
                'amount' => 100000, 'due_date' => $today->copy()->addDays(10),
                'status' => 'pending', 'bank_name' => 'Garanti BBVA',
                'serial_number' => 'CHK-IN-0001',
                'notes' => 'Müşteri ara ödeme çeki',
            ],
            // Müşteriden alınan çek — tahsil edildi (ödendi olarak işaretlendi)
            [
                'direction' => 'received', 'instrument_type' => 'check',
                'party_name' => $contacts['customer_paid']->name,
                'amount' => 150000, 'due_date' => $today->copy()->subDays(5),
                'status' => 'paid', 'bank_name' => 'Akbank',
                'serial_number' => 'CHK-IN-0002',
                'notes' => 'Tahsil edildi',
            ],
            // Müşteriden alınan çek — karşılıksız
            [
                'direction' => 'received', 'instrument_type' => 'check',
                'party_name' => 'Rıza Kılıç',
                'amount' => 75000, 'due_date' => $today->copy()->subDays(15),
                'status' => 'bounced', 'bank_name' => 'Ziraat Bankası',
                'serial_number' => 'CHK-IN-0003',
                'notes' => 'Karşılıksız çıktı — icra süreci',
            ],
            // Tedarikçiye verilen çek — vadesi gelecek
            [
                'direction' => 'given', 'instrument_type' => 'check',
                'party_name' => $contacts['supplier_owed']->name,
                'amount' => 250000, 'due_date' => $today->copy()->addDays(20),
                'status' => 'pending', 'bank_name' => 'Garanti BBVA',
                'serial_number' => 'CHK-OUT-0001',
                'notes' => 'Ana tedarikçiye verilen çek',
            ],
            // Tedarikçiye verilen çek — ödendi
            [
                'direction' => 'given', 'instrument_type' => 'check',
                'party_name' => $contacts['supplier_owed']->name,
                'amount' => 150000, 'due_date' => $today->copy()->subDays(10),
                'status' => 'paid', 'bank_name' => 'Garanti BBVA',
                'serial_number' => 'CHK-OUT-0002',
                'notes' => 'Bankadan ödendi',
            ],
            // Müşteriden alınan senet
            [
                'direction' => 'received', 'instrument_type' => 'promissory_note',
                'party_name' => $contacts['customer_payable']->name,
                'amount' => 100000, 'due_date' => $today->copy()->addDays(45),
                'status' => 'pending', 'bank_name' => null,
                'serial_number' => 'SEN-IN-0001',
                'notes' => 'Taksitli satışın son senedi',
            ],
            // Müşteriden alınan çek — iptal edilmiş
            [
                'direction' => 'received', 'instrument_type' => 'check',
                'party_name' => $contacts['customer_paid']->name,
                'amount' => 50000, 'due_date' => $today->copy()->subDays(30),
                'status' => 'cancelled', 'bank_name' => 'Yapı Kredi',
                'serial_number' => 'CHK-IN-0004',
                'notes' => 'Müşteriyle mutabakat ile iptal edildi',
            ],
        ];

        foreach ($rows as $r) {
            NegotiableInstrument::query()->updateOrCreate(
                ['serial_number' => $r['serial_number']],
                $r,
            );
        }
    }

    // ---------------------------------------------------------------------
    // Krediler & Taksitler
    // ---------------------------------------------------------------------

    private function seedLoans(): void
    {
        // 1) Aktif kredi — bir kısmı ödendi, bir kısmı vadesi yaklaşıyor, biri geçmiş
        $loan1 = Loan::query()->updateOrCreate(
            ['lender_name' => 'Garanti BBVA', 'start_date' => Carbon::now()->subMonths(3)->startOfMonth()->toDateString()],
            [
                'principal' => 600000,
                'interest_rate' => 3.25,
                'term_count' => 12,
                'installment_amount' => 58500,
                'notes' => self::SEED_TAG.' İşletme kredisi',
            ],
        );
        $this->seedLoanInstallments($loan1, paidCount: 2, overdueCount: 1);

        // 2) Yeni kredi — hiç ödeme yapılmadı
        $loan2 = Loan::query()->updateOrCreate(
            ['lender_name' => 'İş Bankası', 'start_date' => Carbon::now()->addDays(7)->toDateString()],
            [
                'principal' => 300000,
                'interest_rate' => 2.95,
                'term_count' => 6,
                'installment_amount' => 54500,
                'notes' => self::SEED_TAG.' Yeni çekilen kısa vadeli',
            ],
        );
        $this->seedLoanInstallments($loan2, paidCount: 0, overdueCount: 0);

        // 3) Tamamı ödenmiş eski kredi
        $loan3 = Loan::query()->updateOrCreate(
            ['lender_name' => 'QNB Finansbank', 'start_date' => Carbon::now()->subMonths(10)->startOfMonth()->toDateString()],
            [
                'principal' => 200000,
                'interest_rate' => 3.75,
                'term_count' => 6,
                'installment_amount' => 38000,
                'notes' => self::SEED_TAG.' Kapanmış kredi',
            ],
        );
        $this->seedLoanInstallments($loan3, paidCount: 6, overdueCount: 0);
    }

    private function seedLoanInstallments(Loan $loan, int $paidCount, int $overdueCount): void
    {
        $start = Carbon::parse($loan->start_date);
        $existing = $loan->installments()->count();
        if ($existing >= $loan->term_count) {
            return;
        }

        for ($i = 1; $i <= $loan->term_count; $i++) {
            $dueDate = $start->copy()->addMonths($i - 1);
            $isPaid = $i <= $paidCount;
            $isOverdue = ! $isPaid && $i <= ($paidCount + $overdueCount) && $dueDate->isPast();

            $paidAmount = $isPaid ? $loan->installment_amount : 0;
            $paidAt = $isPaid ? $dueDate->copy()->subDays(1) : null;

            LoanInstallment::query()->updateOrCreate(
                ['loan_id' => $loan->id, 'sequence' => $i],
                [
                    'due_date' => $dueDate->toDateString(),
                    'amount' => $loan->installment_amount,
                    'paid_amount' => $paidAmount,
                    'paid_at' => $paidAt,
                ],
            );
        }
    }

    // ---------------------------------------------------------------------
    // Personel & Ortaklar
    // ---------------------------------------------------------------------

    /**
     * @param  array<string, TreasuryAccount>  $accounts
     */
    private function seedEmployees(array $accounts): void
    {
        $definitions = [
            [
                'name' => 'Mehmet Personel', 'phone' => '+90 555 111 22 33',
                'email' => self::STAFF_EMAIL, 'hire_date' => Carbon::now()->subYears(2),
                'salary_amount' => 38000, 'notes' => 'Şef satış danışmanı',
                'months_paid' => 3,
            ],
            [
                'name' => 'Ayşe Muhasebe', 'phone' => '+90 555 222 33 44',
                'email' => 'muhasebe@harmansah.test', 'hire_date' => Carbon::now()->subYears(1)->subMonths(2),
                'salary_amount' => 42000, 'notes' => 'Muhasebe & ön muhasebe',
                'months_paid' => 2,
            ],
            [
                'name' => 'Hasan Detay', 'phone' => '+90 555 333 44 55',
                'email' => null, 'hire_date' => Carbon::now()->subMonths(1),
                'salary_amount' => 26000, 'notes' => 'Araç bakım & temizlik',
                'months_paid' => 0,
            ],
        ];

        foreach ($definitions as $d) {
            $emp = Employee::query()->updateOrCreate(
                ['name' => $d['name']],
                [
                    'phone' => $d['phone'],
                    'email' => $d['email'],
                    'hire_date' => $d['hire_date'],
                    'salary_amount' => $d['salary_amount'],
                    'notes' => $d['notes'],
                ],
            );

            for ($m = 1; $m <= (int) $d['months_paid']; $m++) {
                $payDate = Carbon::now()->subMonths($m)->endOfMonth();
                $period = $payDate->copy()->format('Y-m');
                $already = PayrollPayment::query()
                    ->where('employee_id', $emp->id)
                    ->where('period_label', $period)
                    ->exists();
                if ($already) {
                    continue;
                }

                PayrollPayment::query()->create([
                    'employee_id' => $emp->id,
                    'amount' => $d['salary_amount'],
                    'paid_at' => $payDate,
                    'period_label' => $period,
                    'notes' => self::SEED_TAG.' Maaş ödemesi',
                ]);

                TreasuryMovement::query()->create([
                    'treasury_account_id' => $accounts['garanti']->id,
                    'occurred_at' => $payDate,
                    'direction' => 'out',
                    'amount' => $d['salary_amount'],
                    'description' => sprintf('%s Maaş — %s (%s)', self::SEED_TAG, $emp->name, $period),
                ]);
                $accounts['garanti']->decrement('current_balance', (float) $d['salary_amount']);
            }
        }
    }

    private function seedPartners(): void
    {
        $defs = [
            [
                'name' => 'Batuhan Harmansah', 'email' => self::OWNER_EMAIL,
                'phone' => '+90 555 000 11 22', 'share_percent' => 70.00,
                'sort_order' => 1, 'notes' => 'Kurucu ortak',
            ],
            [
                'name' => 'Serkan Harmansah', 'email' => 'serkan@harmansah.test',
                'phone' => '+90 555 000 33 44', 'share_percent' => 30.00,
                'sort_order' => 2, 'notes' => 'Yatırımcı ortak',
            ],
        ];

        foreach ($defs as $d) {
            Partner::query()->updateOrCreate(
                ['name' => $d['name']],
                $d,
            );
        }
    }
}
