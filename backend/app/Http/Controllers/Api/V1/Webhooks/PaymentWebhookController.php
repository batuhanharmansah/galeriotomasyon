<?php

namespace App\Http\Controllers\Api\V1\Webhooks;

use App\Http\Controllers\Controller;
use App\Models\PaymentEvent;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Ödeme sağlayıcı webhook stub'ı.
 *
 * Fail-closed: PAYMENT_WEBHOOK_SECRET yoksa uç kapalıdır; abonelik değiştirilmez.
 * TODO(payment): Stripe/Iyzico gerçek imza şeması ve olay eşlemesi eklenecek.
 */
class PaymentWebhookController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $secret = (string) config('galeri.payment_webhook_secret', '');

        if ($secret === '') {
            Log::warning('payment_webhook.rejected_no_secret', [
                'ip' => $request->ip(),
            ]);

            return response()->json([
                'message' => 'Ödeme webhook uç noktası yapılandırılmamış.',
            ], 503);
        }

        $signature = (string) $request->header('X-Payment-Signature', '');
        $payload = $request->getContent();
        $expected = hash_hmac('sha256', $payload, $secret);

        if ($signature === '' || ! hash_equals($expected, $signature)) {
            Log::warning('payment_webhook.invalid_signature', [
                'ip' => $request->ip(),
            ]);

            return response()->json(['message' => 'Geçersiz imza.'], 401);
        }

        $data = $request->validate([
            'subscription_id' => ['required', 'integer', 'exists:subscriptions,id'],
            'type' => ['required', 'string', 'max:64'],
            'amount' => ['nullable', 'numeric'],
            'provider' => ['nullable', 'string', 'max:64'],
        ]);

        $subscription = Subscription::query()->findOrFail($data['subscription_id']);

        PaymentEvent::query()->create([
            'subscription_id' => $subscription->id,
            'provider' => $data['provider'] ?? 'manual',
            'type' => $data['type'],
            'amount' => $data['amount'] ?? null,
            'payload' => $request->except(['subscription_id']),
        ]);

        // TODO(payment): sağlayıcıya özel durum makinesi
        if ($data['type'] === 'invoice.paid') {
            $subscription->update(['status' => 'active']);
        }

        return response()->json(['received' => true]);
    }
}
