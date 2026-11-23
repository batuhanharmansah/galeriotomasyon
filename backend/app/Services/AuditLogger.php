<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Support\AuditPropertySanitizer;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Request;

class AuditLogger
{
    public static function log(string $action, ?Model $subject = null, array $properties = [], ?int $tenantId = null, ?int $userId = null): void
    {
        AuditLog::query()->create([
            'tenant_id' => $tenantId ?? TenantContext::id(),
            'user_id' => $userId ?? auth()->id(),
            'action' => $action,
            'subject_type' => $subject ? $subject::class : null,
            'subject_id' => $subject?->getKey(),
            // Sırlar gizlenir, kişisel veriler maskelenir (KVKK); bkz. AuditPropertySanitizer.
            'properties' => $properties !== [] ? AuditPropertySanitizer::sanitize($properties) : null,
            'ip_address' => Request::ip(),
        ]);
    }
}
