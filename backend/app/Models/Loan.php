<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Loan extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'lender_name',
        'principal',
        'interest_rate',
        'start_date',
        'term_count',
        'installment_amount',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'principal' => 'decimal:2',
            'interest_rate' => 'decimal:4',
            'installment_amount' => 'decimal:2',
            'start_date' => 'date',
        ];
    }

    public function installments(): HasMany
    {
        return $this->hasMany(LoanInstallment::class);
    }
}
