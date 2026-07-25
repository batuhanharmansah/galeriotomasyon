<?php

namespace App\Providers;

use App\Models\LoanInstallment;
use App\Support\TenantContext;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('login', function (Request $request) {
            $email = (string) $request->input('email', '');

            return Limit::perMinute(8)->by(strtolower($email).'|'.$request->ip());
        });

        RateLimiter::for('public-share', function (Request $request) {
            return Limit::perMinute(120)->by($request->ip());
        });

        Gate::before(function ($user, ?string $ability = null) {
            if ($user && $user->is_super_admin) {
                return true;
            }

            return null;
        });

        Route::bind('loan_installment', function (string $value): LoanInstallment {
            $tenantId = TenantContext::id();
            abort_if(! $tenantId, 404);

            return LoanInstallment::query()
                ->whereHas('loan', fn ($q) => $q->where('tenant_id', $tenantId))
                ->whereKey($value)
                ->firstOrFail();
        });
    }
}
