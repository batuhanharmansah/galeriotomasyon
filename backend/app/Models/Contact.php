<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Contact extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'type',
        'name',
        'phone',
        'email',
        'tax_id',
        'notes',
        'balance',
        'risk_limit_amount',
        'risk_limit_action',
    ];

    protected function casts(): array
    {
        return [
            'balance' => 'decimal:2',
            'risk_limit_amount' => 'decimal:2',
        ];
    }

    /**
     * Yeni bakiye, tanımlı borç limitini aşıyor ve limit "block" modundaysa true döner.
     */
    public function wouldExceedBlockedRiskLimit(float $prospectiveBalance): bool
    {
        if ($this->risk_limit_action !== 'block' || $this->risk_limit_amount === null) {
            return false;
        }

        return $prospectiveBalance > (float) $this->risk_limit_amount;
    }

    public function movements(): HasMany
    {
        return $this->hasMany(ContactMovement::class);
    }
}
