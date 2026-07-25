<?php

namespace App\Support;

use App\Models\Tenant;

final class TenantContext
{
    public function __construct(
        public readonly ?Tenant $tenant = null,
    ) {}

    public static function set(?Tenant $tenant): void
    {
        app()->instance('current_tenant', $tenant);
    }

    public static function id(): ?int
    {
        $t = app()->bound('current_tenant') ? app('current_tenant') : null;

        return $t instanceof Tenant ? $t->id : null;
    }
}
