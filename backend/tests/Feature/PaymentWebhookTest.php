<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PaymentWebhookTest extends TestCase
{
    use RefreshDatabase;

    public function test_webhook_is_closed_when_secret_missing(): void
    {
        config(['galeri.payment_webhook_secret' => '']);

        $response = $this->postJson('/api/v1/webhooks/payment', [
            'subscription_id' => 1,
            'type' => 'invoice.paid',
        ]);

        $response->assertStatus(503)
            ->assertJsonFragment(['message' => 'Ödeme webhook uç noktası yapılandırılmamış.']);
    }

    public function test_webhook_rejects_invalid_signature(): void
    {
        config(['galeri.payment_webhook_secret' => 'test-secret-key']);

        $response = $this->call(
            'POST',
            '/api/v1/webhooks/payment',
            [],
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_ACCEPT' => 'application/json',
                'HTTP_X_PAYMENT_SIGNATURE' => 'invalid',
            ],
            json_encode(['subscription_id' => 1, 'type' => 'invoice.paid']),
        );

        $response->assertStatus(401);
    }

    public function test_webhook_accepts_valid_hmac_and_activates_subscription(): void
    {
        config(['galeri.payment_webhook_secret' => 'test-secret-key']);

        $tenant = Tenant::query()->create([
            'name' => 'Test Galeri',
            'slug' => 'test-galeri',
        ]);
        $plan = Plan::query()->create([
            'name' => 'Standard',
            'slug' => 'standard-test',
            'price_monthly' => 1000,
            'trial_days' => 14,
            'max_users' => 5,
            'is_active' => true,
        ]);
        $subscription = Subscription::query()->create([
            'tenant_id' => $tenant->id,
            'plan_id' => $plan->id,
            'status' => 'trialing',
        ]);

        $body = json_encode([
            'subscription_id' => $subscription->id,
            'type' => 'invoice.paid',
            'amount' => 1000,
            'provider' => 'test',
        ]);
        $signature = hash_hmac('sha256', $body, 'test-secret-key');

        $response = $this->call(
            'POST',
            '/api/v1/webhooks/payment',
            [],
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_ACCEPT' => 'application/json',
                'HTTP_X_PAYMENT_SIGNATURE' => $signature,
            ],
            $body,
        );

        $response->assertOk()->assertJson(['received' => true]);
        $this->assertSame('active', $subscription->fresh()->status);
    }
}
