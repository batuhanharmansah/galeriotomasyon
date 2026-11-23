<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\TenantProvisioningService;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class TenantAdminController extends Controller
{
    public function stats(): JsonResponse
    {
        $byStatus = Subscription::query()
            ->selectRaw('status, count(*) as aggregate')
            ->groupBy('status')
            ->get()
            ->pluck('aggregate', 'status');

        return response()->json([
            'tenants_total' => Tenant::query()->count(),
            'tenants_suspended' => Tenant::query()->whereNotNull('suspended_at')->count(),
            'registration_fee_unpaid' => Tenant::query()->whereNull('registration_fee_paid_at')->count(),
            'registration_fee_paid' => Tenant::query()->whereNotNull('registration_fee_paid_at')->count(),
            'subscriptions_by_status' => $byStatus,
            'config' => [
                'registration_fee_default_amount' => (float) config('galeri.registration_fee_default_amount', 1000),
                'standard_plan_price_monthly' => (float) config('galeri.standard_plan_price_monthly', 1000),
            ],
        ]);
    }

    public function store(Request $request, TenantProvisioningService $provisioning): JsonResponse
    {
        $email = Str::lower(trim((string) $request->input('email', '')));

        $existingUser = $email !== ''
            ? User::query()->whereRaw('LOWER(email) = ?', [$email])->first()
            : null;

        if ($existingUser) {
            if ($existingUser->is_super_admin) {
                throw ValidationException::withMessages([
                    'email' => 'Bu e-posta platform yöneticisine ait; kiracı galerisi eklenemez.',
                ]);
            }

            $data = $request->validate([
                'tenant_name' => ['required', 'string', 'max:255'],
                'name' => ['nullable', 'string', 'max:255'],
                'email' => ['required', 'email', 'max:255'],
            ]);

            try {
                $tenant = $provisioning->provisionAdditionalTenantForOwner(
                    $existingUser,
                    $data['tenant_name'],
                    $data['name'] ?? null,
                );
            } catch (\InvalidArgumentException $e) {
                throw ValidationException::withMessages(['email' => $e->getMessage()]);
            }

            AuditLogger::log(
                'platform.tenant_provisioned',
                $tenant,
                [
                    'owner_email' => $existingUser->email,
                    'owner_name' => $existingUser->name,
                    'existing_user' => true,
                ],
                (int) $tenant->id,
            );

            return response()->json([
                'message' => 'Yeni galeri mevcut kullanıcıya eklendi; giriş e-postası aynı.',
                'user' => $existingUser->fresh(['tenants']),
                'tenant' => $tenant,
            ], 201);
        }

        $data = $request->validate([
            'tenant_name' => ['required', 'string', 'max:255'],
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        $user = $provisioning->registerTenantWithOwner(
            $data['tenant_name'],
            $data['name'],
            $data['email'],
            $data['password'],
        );

        $tenant = $user->tenants()->orderByDesc('tenants.id')->firstOrFail()->load('latestSubscription.plan');

        AuditLogger::log(
            'platform.tenant_provisioned',
            $tenant,
            ['owner_email' => $data['email'], 'owner_name' => $data['name'], 'existing_user' => false],
            (int) $tenant->id,
        );

        return response()->json([
            'message' => 'Galeri ve sahip hesabı oluşturuldu.',
            'user' => $user->fresh(['tenants']),
            'tenant' => $tenant,
        ], 201);
    }

    public function index(Request $request): JsonResponse
    {
        $q = Tenant::query()
            ->with(['latestSubscription.plan', 'owners:id,name,email'])
            ->orderByDesc('id');

        if ($request->boolean('unpaid_registration_fee')) {
            $q->whereNull('registration_fee_paid_at');
        }

        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $q->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('name'), [$like])
                    ->orWhereRaw(Pagination::likeSql('slug'), [$like])
                    ->orWhereRaw(Pagination::likeSql('tax_id'), [$like]);
            });
        }

        return response()->json($q->paginate(Pagination::perPage($request, 30)));
    }

    public function suspend(Tenant $tenant): JsonResponse
    {
        $tenant->forceFill(['suspended_at' => now()])->save();
        AuditLogger::log('platform.tenant_suspended', $tenant);

        return response()->json($tenant->fresh());
    }

    public function resume(Tenant $tenant): JsonResponse
    {
        $tenant->forceFill(['suspended_at' => null])->save();
        AuditLogger::log('platform.tenant_resumed', $tenant);

        return response()->json($tenant->fresh());
    }

    public function updateRegistrationFee(Request $request, Tenant $tenant): JsonResponse
    {
        $data = $request->validate([
            'paid' => ['required', 'boolean'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'note' => ['nullable', 'string', 'max:2000'],
        ]);

        if ($data['paid']) {
            $tenant->registration_fee_paid_at = now();
            if (array_key_exists('amount', $data) && $data['amount'] !== null) {
                $tenant->registration_fee_amount = $data['amount'];
            }
            if (array_key_exists('note', $data)) {
                $tenant->registration_fee_note = $data['note'];
            }
        } else {
            $tenant->forceFill([
                'registration_fee_paid_at' => null,
                'registration_fee_amount' => null,
            ]);
            if (array_key_exists('note', $data)) {
                $tenant->registration_fee_note = $data['note'];
            }
        }

        $tenant->save();

        AuditLogger::log('platform.registration_fee_updated', $tenant, $data);

        return response()->json($tenant->fresh()->load('latestSubscription.plan'));
    }

    public function updateSubscription(Request $request, Tenant $tenant): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:trialing,active,past_due,cancelled'],
            'plan_id' => ['sometimes', 'exists:plans,id'],
        ]);

        $subscription = $tenant->subscriptions()->latest('id')->firstOrFail();
        if (isset($data['plan_id'])) {
            $subscription->plan_id = $data['plan_id'];
        }
        $subscription->status = $data['status'];
        $subscription->save();

        AuditLogger::log('platform.subscription_updated', $subscription, $data);

        return response()->json($subscription->fresh()->load('plan'));
    }
}
