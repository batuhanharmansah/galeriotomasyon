<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * KVKK md. 11 (erişim / veri taşınabilirliği): kullanıcının kendi kişisel verisini JSON olarak verir.
 *
 * Kapsam: hesap bilgisi, galeri üyelikleri + rolleri, bildirim cihazları (token maskeli),
 * kullanıcının kendi işlem (denetim) kayıtları. Şifre hash'i, API token'ları ve başka
 * kullanıcıların verileri ASLA dahil edilmez. Tüm tarihler UTC ISO-8601.
 */
class PersonalDataExporter
{
    /** Denetim kaydı dışa aktarım üst sınırı (bellek koruması). */
    private const AUDIT_LIMIT = 5000;

    /**
     * @return array<string, mixed>
     */
    public function export(User $user): array
    {
        $teamKey = (string) config('permission.column_names.team_foreign_key', 'tenant_id');
        $tables = config('permission.table_names');

        $roleRows = DB::table($tables['model_has_roles'])
            ->join($tables['roles'], $tables['roles'].'.id', '=', $tables['model_has_roles'].'.role_id')
            ->where($tables['model_has_roles'].'.model_id', $user->getKey())
            ->where($tables['model_has_roles'].'.model_type', $user->getMorphClass())
            ->get([$tables['model_has_roles'].'.'.$teamKey.' as tenant_id', $tables['roles'].'.name as role']);

        $directPermissionRows = DB::table($tables['model_has_permissions'])
            ->join($tables['permissions'], $tables['permissions'].'.id', '=', $tables['model_has_permissions'].'.permission_id')
            ->where($tables['model_has_permissions'].'.model_id', $user->getKey())
            ->where($tables['model_has_permissions'].'.model_type', $user->getMorphClass())
            ->get([$tables['model_has_permissions'].'.'.$teamKey.' as tenant_id', $tables['permissions'].'.name as permission']);

        $memberships = $user->tenants()->get()->map(function ($tenant) use ($roleRows, $directPermissionRows): array {
            return [
                'tenant_id' => $tenant->id,
                'tenant_name' => $tenant->name,
                'title' => $tenant->pivot->title,
                'joined_at' => $tenant->pivot->created_at?->utc()->toIso8601String(),
                'roles' => $roleRows->where('tenant_id', $tenant->id)->pluck('role')->values()->all(),
                'direct_permissions' => $directPermissionRows->where('tenant_id', $tenant->id)->pluck('permission')->values()->all(),
            ];
        })->values()->all();

        $devices = $user->expoPushTokens()->get()->map(fn ($t): array => [
            'device_id' => $t->device_id,
            'token_masked' => '…'.substr((string) $t->token, -6),
            'registered_at' => $t->created_at?->utc()->toIso8601String(),
        ])->values()->all();

        $activity = AuditLog::query()
            ->where('user_id', $user->getKey())
            ->orderByDesc('id')
            ->limit(self::AUDIT_LIMIT)
            ->get(['action', 'tenant_id', 'ip_address', 'created_at'])
            ->map(fn ($log): array => [
                'action' => $log->action,
                'tenant_id' => $log->tenant_id,
                'ip_address' => $log->ip_address,
                'created_at' => $log->created_at?->utc()->toIso8601String(),
            ])->values()->all();

        return [
            'meta' => [
                'generated_at' => now()->utc()->toIso8601String(),
                'format_version' => 1,
                'note' => 'Bu dosya KVKK kapsamında hesabınıza ait kişisel verileri içerir. Güvenli saklayınız.',
            ],
            'account' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_super_admin' => (bool) $user->is_super_admin,
                'email_verified_at' => $user->email_verified_at?->utc()->toIso8601String(),
                'created_at' => $user->created_at?->utc()->toIso8601String(),
                'updated_at' => $user->updated_at?->utc()->toIso8601String(),
            ],
            'terms' => $user->termsStatus(),
            'memberships' => $memberships,
            'notification_devices' => $devices,
            'activity_log' => [
                'limit' => self::AUDIT_LIMIT,
                'entries' => $activity,
            ],
        ];
    }
}
