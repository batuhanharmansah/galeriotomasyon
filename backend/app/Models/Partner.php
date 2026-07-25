<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class Partner extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'name',
        'email',
        'phone',
        'share_percent',
        'notes',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'share_percent' => 'decimal:2',
        ];
    }
}
