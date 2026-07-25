<?php

namespace App\Http\Controllers\Api\V1\Webhooks;

use App\Http\Controllers\Controller;
use App\Models\PaymentEvent;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Stub for Stripe/Iyzico — verify signature in production.
 */
class PaymentWebhookController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate([
            'subscription_id' => ['required', 'integer', 'exists:subscriptions,id'],
            'type' => ['required', 'string', 'max:64'],
            'amount' => ['nullable', 'numeric'],
        ]);

        $subscription = Subscription::query()->findOrFail($data['subscription_id']);

        PaymentEvent::query()->create([
            'subscription_id' => $subscription->id,
            'provider' => $request->string('provider', 'manual'),
            'type' => $data['type'],
            'amount' => $data['amount'] ?? null,
            'payload' => $request->except(['subscription_id']),
        ]);

        if ($data['type'] === 'invoice.paid') {
            $subscription->update(['status' => 'active']);
        }

        return response()->json(['received' => true]);
    }
}
