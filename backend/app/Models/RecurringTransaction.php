<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RecurringTransaction extends Model
{
    use BelongsToTenant;

    /** @var list<string> */
    public const FREQUENCIES = ['once', 'daily', 'weekly', 'monthly', 'yearly'];

    protected $fillable = [
        'tenant_id',
        'treasury_account_id',
        'name',
        'direction',
        'amount',
        'frequency',
        'day_of_month',
        'start_date',
        'end_date',
        'next_run_at',
        'last_generated_at',
        'description',
        'notes',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'day_of_month' => 'integer',
            'start_date' => 'date',
            'end_date' => 'date',
            'next_run_at' => 'datetime',
            'last_generated_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function treasuryAccount(): BelongsTo
    {
        return $this->belongsTo(TreasuryAccount::class);
    }
}
