<?php

namespace Database\Factories;

use App\Models\Tenant;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Database\Eloquent\Model;

/**
 * Kiracıya ait (tenant_id taşıyan) modeller için ortak fabrika tabanı.
 *
 * @template TModel of Model
 *
 * @extends Factory<TModel>
 */
abstract class TenantOwnedFactory extends Factory
{
    /**
     * Kaydı belirli bir kiracıya bağlar (BelongsToTenant global scope'u test sırasında
     * `current_tenant` set edilmediği için tenant_id'yi açıkça vermek gerekir).
     */
    public function forTenant(Tenant|int $tenant): static
    {
        return $this->state(fn (): array => [
            'tenant_id' => $tenant instanceof Tenant ? $tenant->id : $tenant,
        ]);
    }
}
