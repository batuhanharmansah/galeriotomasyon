<?php

namespace Tests\Feature;

use Database\Factories\UserFactory;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;

class ResetUserPasswordCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_resets_password_and_revokes_tokens(): void
    {
        $user = UserFactory::new()->create(['email' => 'unuttu@ornek.com', 'password' => Hash::make('Eski#12345')]);
        $user->createToken('telefon');

        $this->artisan('galeri:reset-password', ['email' => 'unuttu@ornek.com', '--password' => 'Yeni#Sifre123'])
            ->assertSuccessful();

        $this->assertTrue(Hash::check('Yeni#Sifre123', $user->fresh()->password));
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_generates_a_password_when_none_given_and_fails_for_unknown_user(): void
    {
        $user = UserFactory::new()->create(['email' => 'a@ornek.com', 'password' => Hash::make('Eski#12345')]);

        $this->artisan('galeri:reset-password', ['email' => 'a@ornek.com'])->assertSuccessful();
        $this->assertFalse(Hash::check('Eski#12345', $user->fresh()->password));

        $this->artisan('galeri:reset-password', ['email' => 'yok@ornek.com'])->assertFailed();
    }
}
