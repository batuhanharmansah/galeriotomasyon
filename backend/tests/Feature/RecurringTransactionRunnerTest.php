<?php

namespace Tests\Feature;

use App\Models\RecurringTransaction;
use App\Services\RecurringTransactionRunner;
use Carbon\Carbon;
use Database\Factories\RecurringTransactionFactory;
use Database\Factories\TreasuryAccountFactory;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApiTestCase;

/**
 * "Yenilenen işlemler": günlük / haftalık / aylık / yıllık / tek seferlik.
 */
class RecurringTransactionRunnerTest extends ApiTestCase
{
    private const NOW = '2026-06-15 10:00:00';

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(self::NOW);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    /**
     * @return array<string, array{0: string, 1: string, 2: string, 3: int|null}>
     *                                                                            [frequency, dueAt, expectedNextRunAt, dayOfMonth]
     */
    public static function frequencies(): array
    {
        return [
            'daily' => ['daily', '2026-06-15 09:00:00', '2026-06-16 09:00:00', null],
            'weekly' => ['weekly', '2026-06-10 08:00:00', '2026-06-17 08:00:00', null],
            'monthly' => ['monthly', '2026-06-05 08:00:00', '2026-07-05 08:00:00', 5],
            'yearly' => ['yearly', '2026-06-15 09:00:00', '2027-06-15 09:00:00', null],
        ];
    }

    #[DataProvider('frequencies')]
    public function test_due_transaction_generates_once_and_advances_next_run(string $frequency, string $dueAt, string $expectedNext, ?int $dayOfMonth): void
    {
        $tenant = $this->createTenant();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(10000)->create();
        $rt = RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => $frequency,
            'day_of_month' => $dayOfMonth,
            'amount' => 1000,
            'direction' => 'out',
            'next_run_at' => $dueAt,
        ]);

        $this->assertSame(1, RecurringTransactionRunner::runDue());

        $this->assertMoney(9000, $this->treasuryBalance($account->id));
        $this->assertDatabaseHas('treasury_movements', [
            'treasury_account_id' => $account->id,
            'tenant_id' => $tenant->id,
            'direction' => 'out',
            'amount' => 1000,
            'reference_type' => RecurringTransaction::class,
            'reference_id' => $rt->id,
            'occurred_at' => $dueAt,
        ]);

        $fresh = RecurringTransaction::withoutGlobalScopes()->findOrFail($rt->id);
        $this->assertSame($expectedNext, $fresh->next_run_at->format('Y-m-d H:i:s'));
        $this->assertTrue($fresh->is_active);
        $this->assertNotNull($fresh->last_generated_at);

        // Çift üretim yok: aynı anda tekrar çalıştırmak hiçbir şey üretmemeli.
        $this->assertSame(0, RecurringTransactionRunner::runDue());
        $this->assertMoney(9000, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 1);
    }

    public function test_income_direction_credits_account(): void
    {
        $tenant = $this->createTenant();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(100)->create();
        RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'direction' => 'in',
            'amount' => 450,
            'frequency' => 'daily',
            'next_run_at' => '2026-06-15 08:00:00',
        ]);

        $this->assertSame(1, RecurringTransactionRunner::runDue());

        $this->assertMoney(550, $this->treasuryBalance($account->id));
        $this->assertDatabaseHas('treasury_movements', ['treasury_account_id' => $account->id, 'direction' => 'in', 'amount' => 450]);
    }

    public function test_once_transaction_runs_a_single_time_and_deactivates(): void
    {
        $tenant = $this->createTenant();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(5000)->create();
        $rt = RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => 'once',
            'amount' => 700,
            'next_run_at' => '2026-06-14 12:00:00',
        ]);

        $this->assertSame(1, RecurringTransactionRunner::runDue());
        $this->assertSame(0, RecurringTransactionRunner::runDue());

        $this->assertFalse(RecurringTransaction::withoutGlobalScopes()->findOrFail($rt->id)->is_active);
        $this->assertMoney(4300, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 1);
    }

    public function test_transaction_deactivates_once_next_occurrence_passes_end_date(): void
    {
        $tenant = $this->createTenant();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(5000)->create();
        $ending = RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => 'monthly',
            'day_of_month' => 5,
            'amount' => 100,
            'next_run_at' => '2026-06-05 08:00:00',
            'end_date' => '2026-07-01',
        ]);
        $continuing = RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => 'monthly',
            'day_of_month' => 5,
            'amount' => 100,
            'next_run_at' => '2026-06-05 08:00:00',
            'end_date' => '2026-12-31',
        ]);

        $this->assertSame(2, RecurringTransactionRunner::runDue());

        $endingFresh = RecurringTransaction::withoutGlobalScopes()->findOrFail($ending->id);
        $continuingFresh = RecurringTransaction::withoutGlobalScopes()->findOrFail($continuing->id);
        $this->assertFalse($endingFresh->is_active, 'end_date sonrasına taşan kayıt pasifleşmeli.');
        $this->assertTrue($continuingFresh->is_active);
        $this->assertSame('2026-07-05', $continuingFresh->next_run_at->toDateString());

        // Pasifleşen kayıt bir daha üretilmez.
        Carbon::setTestNow('2026-08-01 10:00:00');
        $this->assertSame(1, RecurringTransactionRunner::runDue());
        $this->assertMoney(5000 - 100 - 100 - 100, $this->treasuryBalance($account->id));
    }

    public function test_future_and_inactive_transactions_are_skipped(): void
    {
        $tenant = $this->createTenant();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(1000)->create();
        RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => 'daily',
            'next_run_at' => '2026-06-15 10:00:01',
        ]);
        RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => 'daily',
            'next_run_at' => '2026-06-01 10:00:00',
            'is_active' => false,
        ]);

        $this->assertSame(0, RecurringTransactionRunner::runDue());

        $this->assertMoney(1000, $this->treasuryBalance($account->id));
        $this->assertDatabaseCount('treasury_movements', 0);
    }

    public function test_boundary_next_run_exactly_now_is_due(): void
    {
        $tenant = $this->createTenant();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(1000)->create();
        RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => 'daily',
            'amount' => 10,
            'next_run_at' => self::NOW,
        ]);

        $this->assertSame(1, RecurringTransactionRunner::runDue());
    }

    public function test_missed_occurrences_are_caught_up_one_per_run_without_duplicates(): void
    {
        $tenant = $this->createTenant();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(10000)->create();
        RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => 'daily',
            'amount' => 100,
            'next_run_at' => '2026-06-13 09:00:00',
        ]);

        $runs = [];
        for ($i = 0; $i < 5; $i++) {
            $runs[] = RecurringTransactionRunner::runDue();
        }

        $this->assertSame([1, 1, 1, 0, 0], $runs);
        $this->assertMoney(9700, $this->treasuryBalance($account->id));

        $occurredAt = DB::table('treasury_movements')->orderBy('occurred_at')->pluck('occurred_at')->all();
        $this->assertCount(3, array_unique($occurredAt), 'Aynı vade için mükerrer hareket üretildi.');
    }

    public function test_runner_processes_all_tenants_and_only_touches_their_own_accounts(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $accountA = TreasuryAccountFactory::new()->forTenant($tenantA)->withBalance(1000)->create();
        $accountB = TreasuryAccountFactory::new()->forTenant($tenantB)->withBalance(2000)->create();
        foreach ([[$tenantA, $accountA, 100], [$tenantB, $accountB, 250]] as [$tenant, $account, $amount]) {
            RecurringTransactionFactory::new()->forTenant($tenant)->create([
                'treasury_account_id' => $account->id,
                'frequency' => 'daily',
                'amount' => $amount,
                'next_run_at' => '2026-06-15 08:00:00',
            ]);
        }

        $this->assertSame(2, RecurringTransactionRunner::runDue());

        $this->assertMoney(900, $this->treasuryBalance($accountA->id));
        $this->assertMoney(1750, $this->treasuryBalance($accountB->id));
        $this->assertDatabaseHas('treasury_movements', ['tenant_id' => $tenantA->id, 'treasury_account_id' => $accountA->id]);
        $this->assertDatabaseHas('treasury_movements', ['tenant_id' => $tenantB->id, 'treasury_account_id' => $accountB->id]);
    }

    public function test_next_occurrence_calculation(): void
    {
        $from = Carbon::parse('2026-01-31 08:00:00');

        $this->assertSame('2026-02-01 08:00:00', RecurringTransactionRunner::nextOccurrence($from, 'daily')->toDateTimeString());
        $this->assertSame('2026-02-07 08:00:00', RecurringTransactionRunner::nextOccurrence($from, 'weekly')->toDateTimeString());
        // Ay sonu taşması olmaz; gün, 1..28 aralığına sıkıştırılır.
        $this->assertSame('2026-02-28 08:00:00', RecurringTransactionRunner::nextOccurrence($from, 'monthly', 31)->toDateTimeString());
        $this->assertSame('2026-02-01 08:00:00', RecurringTransactionRunner::nextOccurrence($from, 'monthly', 0)->toDateTimeString());
        $this->assertSame('2027-01-31 08:00:00', RecurringTransactionRunner::nextOccurrence($from, 'yearly')->toDateTimeString());
        $this->assertSame('2028-02-28 08:00:00', RecurringTransactionRunner::nextOccurrence(Carbon::parse('2027-02-28 08:00:00'), 'yearly')->toDateTimeString());
        $this->assertSame('2029-02-28 08:00:00', RecurringTransactionRunner::nextOccurrence(Carbon::parse('2028-02-29 08:00:00'), 'yearly')->toDateTimeString());
        $this->assertTrue(RecurringTransactionRunner::nextOccurrence($from, 'once')->gt($from->copy()->addYears(50)));
    }

    public function test_artisan_command_runs_due_transactions(): void
    {
        $tenant = $this->createTenant();
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(1000)->create();
        RecurringTransactionFactory::new()->forTenant($tenant)->create([
            'treasury_account_id' => $account->id,
            'frequency' => 'daily',
            'amount' => 50,
            'next_run_at' => '2026-06-15 08:00:00',
        ]);

        $this->artisan('galeri:generate-recurring-transactions')
            ->expectsOutput('Üretilen işlem: 1')
            ->assertSuccessful();

        $this->assertMoney(950, $this->treasuryBalance($account->id));
    }

    public function test_api_creates_recurring_transaction_and_run_due_endpoint_generates(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->withBalance(3000)->create();
        $this->actingAsMember($owner, $tenant);

        $id = $this->postJson('/api/v1/recurring-transactions', [
            'treasury_account_id' => $account->id,
            'name' => 'Ofis kirası',
            'direction' => 'out',
            'amount' => 1200,
            'frequency' => 'monthly',
            'day_of_month' => 15,
            'start_date' => '2026-06-15',
        ])->assertCreated()->json('id');

        $this->postJson('/api/v1/recurring-transactions/run-due')
            ->assertOk()
            ->assertJson(['generated' => 1]);

        $this->assertMoney(1800, $this->treasuryBalance($account->id));
        $this->assertSame('2026-07-15', RecurringTransaction::withoutGlobalScopes()->findOrFail($id)->next_run_at->toDateString());
    }

    public function test_api_validation_and_permissions(): void
    {
        $tenant = $this->createTenant();
        $other = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $viewer = $this->createMember($tenant, ['treasury.view']);
        $account = TreasuryAccountFactory::new()->forTenant($tenant)->create();
        $foreignAccount = TreasuryAccountFactory::new()->forTenant($other)->create();

        $valid = [
            'treasury_account_id' => $account->id,
            'name' => 'Abonelik',
            'direction' => 'out',
            'amount' => 10,
            'frequency' => 'weekly',
            'start_date' => '2026-06-15',
        ];

        $this->actingAsMember($owner, $tenant);
        $this->postJson('/api/v1/recurring-transactions', [...$valid, 'frequency' => 'hourly'])
            ->assertStatus(422)->assertJsonValidationErrors('frequency');
        $this->postJson('/api/v1/recurring-transactions', [...$valid, 'end_date' => '2026-01-01'])
            ->assertStatus(422)->assertJsonValidationErrors('end_date');
        $this->postJson('/api/v1/recurring-transactions', [...$valid, 'treasury_account_id' => $foreignAccount->id])
            ->assertStatus(422)->assertJsonValidationErrors('treasury_account_id');
        $this->postJson('/api/v1/recurring-transactions', [...$valid, 'day_of_month' => 31])
            ->assertStatus(422)->assertJsonValidationErrors('day_of_month');

        $this->actingAsMember($viewer, $tenant);
        $this->getJson('/api/v1/recurring-transactions')->assertOk();
        $this->postJson('/api/v1/recurring-transactions', $valid)->assertForbidden();
        $this->postJson('/api/v1/recurring-transactions/run-due')->assertForbidden();
    }
}
