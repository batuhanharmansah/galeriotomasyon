<?php

namespace App\Support;

use Illuminate\Validation\Rules\Exists;

/**
 * Validation `exists:` kuralları Eloquent global scope kullanmaz.
 * Kiracı izolasyonu için tenant_id filtresi zorunlu.
 */
class TenantScoped
{
    public static function exists(string $table, string $column = 'id'): Exists
    {
        $tenantId = TenantContext::id();
        abort_if(! $tenantId, 422, 'Aktif galeri (tenant) gerekli.');

        return (new Exists($table, $column))->where('tenant_id', $tenantId);
    }
}
