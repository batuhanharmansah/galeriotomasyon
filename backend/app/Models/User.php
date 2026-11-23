<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

#[Fillable(['name', 'email', 'password', 'is_super_admin'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasRoles, Notifiable;

    protected string $guard_name = 'web';

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_super_admin' => 'boolean',
            'terms_accepted_at' => 'datetime',
        ];
    }

    public function tenants(): BelongsToMany
    {
        return $this->belongsToMany(Tenant::class)->withPivot('title')->withTimestamps();
    }

    public function expoPushTokens(): HasMany
    {
        return $this->hasMany(ExpoPushToken::class);
    }

    /**
     * Kullanıcının güncel Kullanım Koşulları sürümünü kabul edip etmediği.
     * Süper yönetici de dahil herkes için geçerlidir.
     *
     * @return array{current_version: string, accepted_version: ?string, accepted_at: ?string, requires_acceptance: bool}
     */
    public function termsStatus(): array
    {
        $current = (string) config('galeri.terms_version');

        return [
            'current_version' => $current,
            'accepted_version' => $this->terms_version,
            'accepted_at' => $this->terms_accepted_at?->toIso8601String(),
            'requires_acceptance' => $this->terms_accepted_at === null || $this->terms_version !== $current,
        ];
    }
}
