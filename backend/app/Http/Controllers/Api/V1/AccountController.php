<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\AccountDeletionService;
use App\Services\AuditLogger;
use App\Services\PersonalDataExporter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/**
 * Hesap yaşam döngüsü: kullanım koşulları kabulü, kişisel veri dışa aktarma (KVKK md. 11)
 * ve hesap silme (mağaza zorunluluğu). Kiracı bağlamı gerektirmez; yalnızca oturum açmış kullanıcıya özgüdür.
 */
class AccountController extends Controller
{
    public function __construct(
        private readonly AccountDeletionService $deletion,
        private readonly PersonalDataExporter $exporter,
    ) {}

    /**
     * Kullanım Koşulları / Aydınlatma metninin güncel sürümünü kabul eder.
     */
    public function acceptTerms(Request $request): JsonResponse
    {
        $user = $request->user();
        $current = (string) config('galeri.terms_version');

        $data = $request->validate([
            'version' => ['required', 'string', 'max:32'],
            'accept' => ['required', 'accepted'],
        ]);

        if ($data['version'] !== $current) {
            throw ValidationException::withMessages([
                'version' => 'Koşullar güncellendi. Lütfen güncel metni okuyup tekrar onaylayın.',
            ]);
        }

        $user->forceFill([
            'terms_accepted_at' => now()->utc(),
            'terms_version' => $current,
        ])->save();

        $tenantHeader = (int) $request->header('X-Tenant-Id', 0);
        AuditLogger::log('auth.terms_accepted', $user, ['version' => $current], $tenantHeader > 0 ? $tenantHeader : null, $user->id);

        return response()->json(['terms' => $user->fresh()->termsStatus()]);
    }

    /**
     * Oturum açmış kullanıcı kendi şifresini değiştirir (mevcut şifre zorunlu).
     * Diğer cihazlardaki oturumlar (token) kapatılır; mevcut oturum açık kalır.
     */
    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ]);

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'Mevcut şifre hatalı.',
            ]);
        }

        if (Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'password' => 'Yeni şifre mevcut şifreyle aynı olamaz.',
            ]);
        }

        $user->forceFill(['password' => Hash::make($data['password'])])->save();

        $currentTokenId = $user->currentAccessToken()?->id;
        $user->tokens()->when($currentTokenId, fn ($q) => $q->where('id', '!=', $currentTokenId))->delete();

        $tenantHeader = (int) $request->header('X-Tenant-Id', 0);
        AuditLogger::log('auth.password_changed', $user, [], $tenantHeader > 0 ? $tenantHeader : null, $user->id);

        return response()->json(['message' => 'Şifreniz güncellendi.']);
    }

    /**
     * Kullanıcının kendi kişisel verilerini JSON olarak indirir.
     */
    public function export(Request $request): JsonResponse
    {
        $user = $request->user();
        AuditLogger::log('account.exported', $user, [], null, $user->id);

        return response()->json($this->exporter->export($user), 200, [
            'Content-Disposition' => 'attachment; filename="kisisel-verilerim.json"',
            'Cache-Control' => 'no-store',
        ], JSON_UNESCAPED_UNICODE);
    }

    /**
     * Hesabı kalıcı olarak siler.
     *
     * - Şifre doğrulaması zorunlu.
     * - Kullanıcı bir galerinin tek sahibi ise `confirm_tenant_deletion=true` olmadan 409 döner
     *   ve silinecek galerileri listeler; onayla birlikte galeri verisi de kalıcı silinir.
     */
    public function destroy(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->is_super_admin) {
            return response()->json([
                'message' => 'Süper yönetici hesabı bu uçtan silinemez. Platform sahibi ile iletişime geçin.',
            ], 403);
        }

        $data = $request->validate([
            'password' => ['required', 'string'],
            'confirm_tenant_deletion' => ['sometimes', 'boolean'],
        ]);

        if (! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'password' => 'Şifre hatalı.',
            ]);
        }

        $ownedTenants = $this->deletion->tenantsToBeDeleted($user);
        if ($ownedTenants->isNotEmpty() && ! ($data['confirm_tenant_deletion'] ?? false)) {
            return response()->json([
                'message' => 'Bu hesap aşağıdaki galerilerin tek sahibidir. Hesabı silerseniz bu galerilerin TÜM verileri (araç, cari, kasa, belgeler, ekip hesapları) kalıcı olarak silinir. Devam etmek için onaylayın.',
                'requires_tenant_deletion_confirmation' => true,
                'owned_tenants' => $ownedTenants->map(fn ($t): array => ['id' => $t->id, 'name' => $t->name])->all(),
            ], 409);
        }

        $result = $this->deletion->delete($user);

        return response()->json([
            'message' => 'Hesabınız silindi.',
            'deleted_tenant_ids' => $result['deleted_tenant_ids'],
        ]);
    }
}
