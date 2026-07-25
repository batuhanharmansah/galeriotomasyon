<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Support\AuditActionDictionary;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'action' => ['nullable', 'string', 'max:128'],
            'per_page' => ['nullable', 'integer', 'min:10', 'max:100'],
        ]);

        $q = AuditLog::query()
            ->where('tenant_id', TenantContext::id())
            ->with('user:id,name')
            ->orderByDesc('id');

        if (! empty($filters['action'])) {
            $q->where('action', $filters['action']);
        }

        $paginator = $q->paginate($filters['per_page'] ?? 30)->through(
            fn (AuditLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'label' => AuditActionDictionary::label($log->action),
                'user_name' => $log->user?->name,
                'subject_type' => $log->subject_type,
                'subject_id' => $log->subject_id,
                'properties' => $log->properties,
                'ip_address' => $log->ip_address,
                'created_at' => $log->created_at?->toIso8601String(),
            ],
        );

        return response()->json($paginator);
    }
}
