<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VehicleMaintenance extends Model
{
    use BelongsToTenant;

    protected $table = 'vehicle_maintenance_records';

    protected $fillable = [
        'tenant_id',
        'vehicle_id',
        'performed_at',
        'km',
        'service_name',
        'service_type',
        'maintenance_type',
        'description',
        'cost',
        'treasury_account_id',
        'invoice_no',
        'next_service_due_at',
        'next_service_due_km',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'performed_at' => 'date',
            'next_service_due_at' => 'date',
            'cost' => 'decimal:2',
            'km' => 'integer',
            'next_service_due_km' => 'integer',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function treasuryAccount(): BelongsTo
    {
        return $this->belongsTo(TreasuryAccount::class);
    }
}
