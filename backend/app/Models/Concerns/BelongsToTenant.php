<?php

namespace App\Models\Concerns;

use App\Models\Tenant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

trait BelongsToTenant
{
    public static function bootBelongsToTenant(): void
    {
        static::addGlobalScope('tenant', function (Builder $builder): void {
            $tenant = app()->bound('current_tenant') ? app('current_tenant') : null;
            if ($tenant instanceof Tenant) {
                $builder->where($builder->getModel()->getTable().'.tenant_id', $tenant->id);
            }
        });

        static::creating(function (Model $model): void {
            if (! $model->getAttribute('tenant_id')) {
                $tenant = app()->bound('current_tenant') ? app('current_tenant') : null;
                if ($tenant instanceof Tenant) {
                    $model->setAttribute('tenant_id', $tenant->id);
                }
            }
        });
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
