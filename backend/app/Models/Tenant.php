<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Tenant extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'tax_id',
        'address',
        'phone',
        'logo_path',
        'currency',
        'locale',
        'settings',
        'storage_quota_mb',
        'suspended_at',
        'trial_ends_at',
        'registration_fee_paid_at',
        'registration_fee_amount',
        'registration_fee_note',
    ];

    protected function casts(): array
    {
        return [
            'settings' => 'array',
            'suspended_at' => 'datetime',
            'trial_ends_at' => 'datetime',
            'registration_fee_paid_at' => 'datetime',
            'registration_fee_amount' => 'decimal:2',
        ];
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withPivot('title')->withTimestamps();
    }

    /** Pivot title = Owner olan sahip kullanıcılar (genelde bir kişi). */
    public function owners(): BelongsToMany
    {
        return $this->belongsToMany(User::class)
            ->withPivot('title')
            ->withTimestamps()
            ->wherePivot('title', 'Owner');
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function latestSubscription(): HasOne
    {
        return $this->hasOne(Subscription::class)->latestOfMany();
    }
}
