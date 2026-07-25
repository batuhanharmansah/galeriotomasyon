<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VehicleSale extends Model
{
    use BelongsToTenant;

    public const PAYMENT_METHODS = ['cash', 'bank_transfer', 'credit', 'mixed'];

    protected $fillable = [
        'tenant_id',
        'vehicle_id',
        'contact_id',
        'treasury_account_id',
        'sale_price',
        'sale_invoice_no',
        'sold_at',
        'payment_method',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'sale_price' => 'decimal:2',
            'sold_at' => 'datetime',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }

    public function treasuryAccount(): BelongsTo
    {
        return $this->belongsTo(TreasuryAccount::class);
    }
}
