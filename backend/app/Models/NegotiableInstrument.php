<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class NegotiableInstrument extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'direction',
        'instrument_type',
        'party_name',
        'amount',
        'due_date',
        'status',
        'bank_name',
        'serial_number',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'due_date' => 'date',
        ];
    }
}
