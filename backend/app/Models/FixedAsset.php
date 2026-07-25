<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class FixedAsset extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'name',
        'category',
        'description',
        'purchase_price',
        'purchase_date',
        'current_value',
        'useful_life_years',
    ];

    protected function casts(): array
    {
        return [
            'purchase_price' => 'decimal:2',
            'purchase_date' => 'date',
            'current_value' => 'decimal:2',
            'useful_life_years' => 'integer',
        ];
    }
}
