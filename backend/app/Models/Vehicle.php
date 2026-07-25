<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class Vehicle extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'plate',
        'vin',
        'km',
        'purchase_invoice_no',
        'purchase_price',
        'sale_price',
        'sale_invoice_no',
        'status',
        'purchased_at',
        'sold_at',
        'notes',
        'traffic_insurance_company',
        'traffic_insurance_policy_no',
        'traffic_insurance_starts_on',
        'traffic_insurance_ends_on',
        'casco_company',
        'casco_policy_no',
        'casco_starts_on',
        'casco_ends_on',
        'inspection_valid_until',
        'motor_vehicle_tax_due_on',
        'public_share_token',
        'public_share_enabled_at',
        'damage_record',
        'accident_record',
        'chassis_status',
        'engine_status',
        'service_history',
        'key_count',
        'body_condition',
        'painted_parts_count',
        'changed_parts_count',
        'last_expertise_at',
        'last_expertise_company',
        'last_expertise_report_no',
        'warranty_expires_on',
    ];

    protected $hidden = [
        'public_share_token',
    ];

    protected function casts(): array
    {
        return [
            'purchase_price' => 'decimal:2',
            'sale_price' => 'decimal:2',
            'purchased_at' => 'datetime',
            'sold_at' => 'datetime',
            'traffic_insurance_starts_on' => 'date',
            'traffic_insurance_ends_on' => 'date',
            'casco_starts_on' => 'date',
            'casco_ends_on' => 'date',
            'inspection_valid_until' => 'date',
            'motor_vehicle_tax_due_on' => 'date',
            'public_share_enabled_at' => 'datetime',
            'damage_record' => 'decimal:2',
            'key_count' => 'integer',
            'body_condition' => 'array',
            'painted_parts_count' => 'integer',
            'changed_parts_count' => 'integer',
            'last_expertise_at' => 'date',
            'warranty_expires_on' => 'date',
        ];
    }

    public function publicShareUrl(): ?string
    {
        if (! $this->public_share_token) {
            return null;
        }

        return url('/s/'.$this->public_share_token);
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(Expense::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(VehiclePhoto::class)->orderBy('sort_order')->orderBy('id');
    }

    public function documents(): MorphMany
    {
        return $this->morphMany(Document::class, 'documentable');
    }

    public function sale(): HasOne
    {
        return $this->hasOne(VehicleSale::class);
    }

    public function maintenanceRecords(): HasMany
    {
        return $this->hasMany(VehicleMaintenance::class)
            ->orderByDesc('performed_at')
            ->orderByDesc('id');
    }

    public function recomputeBodyCondition(): void
    {
        $map = is_array($this->body_condition) ? $this->body_condition : [];
        $painted = 0;
        $changed = 0;
        foreach ($map as $state) {
            $s = is_string($state) ? strtolower($state) : '';
            if (in_array($s, ['boyali', 'boyalı', 'painted', 'lokal_boya', 'lokal', 'local_paint'], true)) {
                $painted++;
            } elseif (in_array($s, ['degisen', 'değişen', 'replaced', 'changed'], true)) {
                $changed++;
            }
        }
        $this->painted_parts_count = $painted;
        $this->changed_parts_count = $changed;
    }

    public function computedProfit(): ?float
    {
        if ($this->sale_price === null) {
            return null;
        }

        $expenseTotal = (float) $this->expenses()->sum('amount');

        return (float) $this->sale_price - (float) $this->purchase_price - $expenseTotal;
    }
}
