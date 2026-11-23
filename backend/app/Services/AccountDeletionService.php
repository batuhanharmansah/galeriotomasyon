<?php

namespace App\Services;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Kullanıcının kendi hesabını silmesi (App Store 5.1.1(v) / Google Play / KVKK md. 7).
 *
 * Kurallar:
 *  - Süper yönetici bu uçtan silinemez (platform sahipliği kaybolmasın).
 *  - Bir galerinin TEK "Owner"ı ise galeri verisi de silinir; bu yalnızca açık onayla yapılır.
 *  - Galerinin başka Owner'ı varsa kullanıcı sadece galeriden ayrılır, veriler kalır.
 *  - Silinen galerilere yalnızca bağlı olan diğer (süper yönetici olmayan) kullanıcılar da silinir;
 *    aksi halde hiçbir galerisi olmayan "yetim" hesaplar kalırdı.
 *  - Denetim kaydı, kişisel veri içermeyecek şekilde (e-posta hash'i) tutulur; user_id/tenant_id
 *    FK'leri nullOnDelete olduğundan kayıt silme sonrasında da kalır (saklama süresi: galeri:prune-audit-logs).
 */
class AccountDeletionService
{
    /**
     * Kullanıcının tek Owner olduğu galeriler (hesap silinirse bu galeriler de silinir).
     *
     * @return Collection<int, Tenant>
     */
    public function tenantsToBeDeleted(User $user): Collection
    {
        return $user->tenants()
            ->wherePivot('title', 'Owner')
            ->get()
            ->filter(function (Tenant $tenant) use ($user): bool {
                return ! $tenant->users()
                    ->wherePivot('title', 'Owner')
                    ->where('users.id', '!=', $user->id)
                    ->exists();
            })
            ->values();
    }

    /**
     * @return array{deleted_user_id: int, deleted_tenant_ids: list<int>, removed_user_ids: list<int>}
     */
    public function delete(User $user): array
    {
        $tenantsToDelete = $this->tenantsToBeDeleted($user);
        $tenantIds = $tenantsToDelete->pluck('id')->map(fn ($id) => (int) $id)->all();
        $userId = (int) $user->id;
        $emailHash = hash('sha256', mb_strtolower((string) $user->email));

        /** @var list<int> $orphanUserIds */
        $orphanUserIds = [];

        DB::transaction(function () use ($user, $tenantIds, $userId, $emailHash, &$orphanUserIds): void {
            // Denetim kaydı önce yazılır; tenant silinince tenant_id NULL olur, kayıt kalır.
            AuditLogger::log(
                'account.deleted',
                null,
                [
                    'deleted_user_id' => $userId,
                    'email_sha256' => $emailHash,
                    'deleted_tenant_ids' => $tenantIds,
                ],
                $tenantIds[0] ?? null,
                $userId,
            );

            if ($tenantIds !== []) {
                $orphanUserIds = $this->orphanedMemberIds($tenantIds, $userId);
                foreach ($tenantIds as $tenantId) {
                    $this->purgeTenantRbac($tenantId);
                }
                Tenant::query()->whereIn('id', $tenantIds)->delete();
            }

            foreach ($orphanUserIds as $orphanId) {
                $orphan = User::query()->find($orphanId);
                if ($orphan) {
                    $this->purgeUser($orphan);
                }
            }

            $this->purgeUser($user);
        });

        // Dosyalar işlem tamamlandıktan sonra silinir (geri alınamaz olduğu için).
        foreach ($tenantIds as $tenantId) {
            $this->purgeTenantFiles($tenantId);
        }

        return [
            'deleted_user_id' => $userId,
            'deleted_tenant_ids' => $tenantIds,
            'removed_user_ids' => $orphanUserIds,
        ];
    }

    /**
     * Silinecek galerilerin, başka hiçbir galerisi olmayan diğer üyeleri.
     *
     * @param  list<int>  $tenantIds
     * @return list<int>
     */
    private function orphanedMemberIds(array $tenantIds, int $exceptUserId): array
    {
        $memberIds = DB::table('tenant_user')
            ->whereIn('tenant_id', $tenantIds)
            ->where('user_id', '!=', $exceptUserId)
            ->pluck('user_id')
            ->unique();

        $orphans = [];
        foreach ($memberIds as $memberId) {
            $user = User::query()->find($memberId);
            if (! $user || $user->is_super_admin) {
                continue;
            }
            $hasOtherTenant = DB::table('tenant_user')
                ->where('user_id', $memberId)
                ->whereNotIn('tenant_id', $tenantIds)
                ->exists();
            if (! $hasOtherTenant) {
                $orphans[] = (int) $memberId;
            }
        }

        return $orphans;
    }

    private function purgeUser(User $user): void
    {
        $user->tokens()->delete();
        $user->expoPushTokens()->delete();

        $tables = config('permission.table_names');
        foreach (['model_has_roles', 'model_has_permissions'] as $key) {
            DB::table($tables[$key])
                ->where('model_id', $user->getKey())
                ->where('model_type', $user->getMorphClass())
                ->delete();
        }

        DB::table('sessions')->where('user_id', $user->getKey())->delete();
        $user->tenants()->detach();
        $user->delete();
    }

    private function purgeTenantRbac(int $tenantId): void
    {
        $tables = config('permission.table_names');
        $teamKey = (string) config('permission.column_names.team_foreign_key', 'tenant_id');

        $roleIds = DB::table($tables['roles'])->where($teamKey, $tenantId)->pluck('id');
        if ($roleIds->isNotEmpty()) {
            DB::table($tables['role_has_permissions'])->whereIn('role_id', $roleIds)->delete();
        }
        DB::table($tables['model_has_roles'])->where($teamKey, $tenantId)->delete();
        DB::table($tables['model_has_permissions'])->where($teamKey, $tenantId)->delete();
        DB::table($tables['roles'])->where($teamKey, $tenantId)->delete();
    }

    private function purgeTenantFiles(int $tenantId): void
    {
        foreach (['documents', 'vehicles'] as $root) {
            Storage::disk('public')->deleteDirectory($root.'/'.$tenantId);
        }
    }
}
