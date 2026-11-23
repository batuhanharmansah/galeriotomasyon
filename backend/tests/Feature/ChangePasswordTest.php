<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Hash;
use Tests\Support\ApiTestCase;

/**
 * Kullanıcı kendi şifresini değiştirebilir (mevcut şifre zorunlu).
 */
class ChangePasswordTest extends ApiTestCase
{
    private function member(): array
    {
        $tenant = $this->createTenant();
        $user = $this->createMember($tenant, 'owner', ['password' => Hash::make('EskiSifre#123')]);

        return [$tenant, $user];
    }

    public function test_password_is_changed_with_correct_current_password(): void
    {
        [$tenant, $user] = $this->member();
        $this->actingAsMember($user, $tenant);

        $this->postJson('/api/v1/me/password', [
            'current_password' => 'EskiSifre#123',
            'password' => 'YeniSifre#4567',
            'password_confirmation' => 'YeniSifre#4567',
        ])->assertOk();

        $this->assertTrue(Hash::check('YeniSifre#4567', $user->fresh()->password));
        $this->assertDatabaseHas('audit_logs', ['user_id' => $user->id, 'action' => 'auth.password_changed']);
    }

    public function test_wrong_current_password_is_rejected(): void
    {
        [$tenant, $user] = $this->member();
        $this->actingAsMember($user, $tenant);

        $this->postJson('/api/v1/me/password', [
            'current_password' => 'yanlis',
            'password' => 'YeniSifre#4567',
            'password_confirmation' => 'YeniSifre#4567',
        ])->assertStatus(422)->assertJsonValidationErrors('current_password');

        $this->assertTrue(Hash::check('EskiSifre#123', $user->fresh()->password));
    }

    public function test_confirmation_mismatch_weak_and_same_password_are_rejected(): void
    {
        [$tenant, $user] = $this->member();
        $this->actingAsMember($user, $tenant);

        $this->postJson('/api/v1/me/password', [
            'current_password' => 'EskiSifre#123', 'password' => 'YeniSifre#4567', 'password_confirmation' => 'baska',
        ])->assertStatus(422)->assertJsonValidationErrors('password');

        $this->postJson('/api/v1/me/password', [
            'current_password' => 'EskiSifre#123', 'password' => '123', 'password_confirmation' => '123',
        ])->assertStatus(422)->assertJsonValidationErrors('password');

        $this->postJson('/api/v1/me/password', [
            'current_password' => 'EskiSifre#123', 'password' => 'EskiSifre#123', 'password_confirmation' => 'EskiSifre#123',
        ])->assertStatus(422)->assertJsonValidationErrors('password');
    }

    public function test_requires_authentication(): void
    {
        $this->postJson('/api/v1/me/password', [])->assertUnauthorized();
    }

    public function test_other_sessions_are_revoked_but_current_stays(): void
    {
        [$tenant, $user] = $this->member();
        $user->createToken('telefon');
        $this->assertSame(1, $user->tokens()->count());

        $this->actingAsMember($user, $tenant);
        $this->postJson('/api/v1/me/password', [
            'current_password' => 'EskiSifre#123',
            'password' => 'YeniSifre#4567',
            'password_confirmation' => 'YeniSifre#4567',
        ])->assertOk();

        $this->assertSame(0, $user->fresh()->tokens()->count());
    }
}
