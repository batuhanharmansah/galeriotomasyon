<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Employee extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'name',
        'tc_no',
        'title',
        'department',
        'phone',
        'email',
        'hire_date',
        'salary_amount',
        'bank_name',
        'iban',
        'payment_cycle',
        'payment_period',
        'opening_balance',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'hire_date' => 'date',
            'salary_amount' => 'decimal:2',
            'payment_cycle' => 'integer',
            'opening_balance' => 'decimal:2',
        ];
    }

    public function payrollPayments(): HasMany
    {
        return $this->hasMany(PayrollPayment::class);
    }
}
