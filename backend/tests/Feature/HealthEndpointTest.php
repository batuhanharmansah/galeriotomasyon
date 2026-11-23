<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

class HealthEndpointTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_is_ok_without_authentication_and_leaks_nothing(): void
    {
        $response = $this->getJson('/api/health');

        $response->assertOk()
            ->assertExactJsonStructure([
                'status',
                'checks' => ['database', 'cache', 'queue', 'storage'],
                'timestamp',
            ])
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('checks.database', 'ok')
            ->assertJsonPath('checks.cache', 'ok')
            ->assertJsonPath('checks.queue', 'ok')
            ->assertJsonPath('checks.storage', 'ok');

        $body = $response->getContent();
        $this->assertStringNotContainsString((string) config('app.key'), $body);
        $this->assertStringNotContainsString(base_path(), $body);
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }

    public function test_laravel_up_endpoint_still_works(): void
    {
        $this->get('/up')->assertOk();
    }

    public function test_failure_returns_503_without_exception_details(): void
    {
        Cache::shouldReceive('put')->andThrow(new RuntimeException('redis://:hunter2@internal-host:6379 refused'));

        $response = $this->getJson('/api/health');

        $response->assertStatus(503)
            ->assertJsonPath('status', 'degraded')
            ->assertJsonPath('checks.cache', 'fail')
            ->assertJsonPath('checks.database', 'ok');

        $this->assertStringNotContainsString('hunter2', $response->getContent());
        $this->assertStringNotContainsString('internal-host', $response->getContent());
    }

    public function test_stalled_database_queue_is_reported_as_failure(): void
    {
        config(['queue.default' => 'database', 'galeri.health.queue_stall_seconds' => 300]);

        DB::table('jobs')->insert([
            'queue' => 'default',
            'payload' => '{}',
            'attempts' => 0,
            'reserved_at' => null,
            'available_at' => now()->subHour()->getTimestamp(),
            'created_at' => now()->subHour()->getTimestamp(),
        ]);

        $this->getJson('/api/health')
            ->assertStatus(503)
            ->assertJsonPath('checks.queue', 'fail')
            ->assertJsonPath('checks.database', 'ok');
    }

    public function test_fresh_pending_job_does_not_fail_queue_check(): void
    {
        config(['queue.default' => 'database']);

        DB::table('jobs')->insert([
            'queue' => 'default',
            'payload' => '{}',
            'attempts' => 0,
            'reserved_at' => null,
            'available_at' => now()->getTimestamp(),
            'created_at' => now()->getTimestamp(),
        ]);

        $this->getJson('/api/health')->assertOk()->assertJsonPath('checks.queue', 'ok');
    }
}
