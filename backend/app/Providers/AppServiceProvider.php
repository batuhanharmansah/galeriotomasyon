<?php

namespace App\Providers;

use App\Models\LoanInstallment;
use App\Support\TenantContext;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        if (app()->environment('production') && config('app.debug') === true) {
            Log::warning('Güvenlik: Production ortamında APP_DEBUG=true. Mutlaka false yapın.');
        }

        RateLimiter::for('login', function (Request $request) {
            $email = (string) $request->input('email', '');

            return Limit::perMinute(8)->by(strtolower($email).'|'.$request->ip())
                ->response(function () {
                    return response()->json([
                        'message' => 'Çok fazla giriş denemesi. Lütfen bir dakika sonra tekrar deneyin.',
                    ], 429);
                });
        });

        // Uptime monitörleri dakikada 1-2 istek atar; DB/cache/disk probe'unu kötüye kullanıma karşı sınırla.
        RateLimiter::for('health', function (Request $request) {
            return Limit::perMinute(30)->by('health:'.$request->ip());
        });

        RateLimiter::for('public-share', function (Request $request) {
            return Limit::perMinute(120)->by($request->ip());
        });

        // Genel API: kullanıcı veya IP başına dakikada 120 istek
        RateLimiter::for('api', function (Request $request) {
            $key = $request->user()?->id ?: $request->ip();

            return Limit::perMinute(120)->by((string) $key)
                ->response(function () {
                    return response()->json([
                        'message' => 'İstek limiti aşıldı. Lütfen kısa süre sonra tekrar deneyin.',
                    ], 429);
                });
        });

        // Yazma uçları (POST/PUT/PATCH/DELETE) için daha sıkı; GET'ler Limit::none
        RateLimiter::for('api-write', function (Request $request) {
            if (! in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
                return Limit::none();
            }

            $key = $request->user()?->id ?: $request->ip();

            return Limit::perMinute(60)->by('write:'.(string) $key)
                ->response(function () {
                    return response()->json([
                        'message' => 'Yazma isteği limiti aşıldı. Lütfen kısa süre sonra tekrar deneyin.',
                    ], 429);
                });
        });

        // Fotoğraf / belge yükleme
        RateLimiter::for('uploads', function (Request $request) {
            $key = $request->user()?->id ?: $request->ip();

            return Limit::perMinute(20)->by('upload:'.(string) $key)
                ->response(function () {
                    return response()->json([
                        'message' => 'Dosya yükleme limiti aşıldı. Lütfen bir dakika bekleyin.',
                    ], 429);
                });
        });

        // Hesap silme / kişisel veri dışa aktarma / koşul kabulü: şifre denemesine karşı sıkı limit
        RateLimiter::for('account-sensitive', function (Request $request) {
            $key = $request->user()?->id ?: $request->ip();

            return Limit::perMinute(5)->by('account:'.(string) $key)
                ->response(function () {
                    return response()->json([
                        'message' => 'Çok fazla deneme. Lütfen bir dakika sonra tekrar deneyin.',
                    ], 429);
                });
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
