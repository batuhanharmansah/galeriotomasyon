<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Destek aracı: şifresini unutan müşterinin şifresini sıfırlar (e-posta ile "şifremi unuttum" akışı gelene kadar).
 *
 *   php artisan galeri:reset-password musteri@ornek.com            # rastgele şifre üretir ve ekrana yazar
 *   php artisan galeri:reset-password musteri@ornek.com --password='Yeni#Sifre123'
 */
class ResetUserPasswordCommand extends Command
{
    protected $signature = 'galeri:reset-password {email : Kullanıcının e-postası} {--password= : Belirtilmezse rastgele üretilir (min. 12 karakter)}';

    protected $description = 'Bir kullanıcının şifresini sıfırlar ve tüm oturumlarını kapatır.';

    public function handle(): int
    {
        $user = User::query()->where('email', (string) $this->argument('email'))->first();
        if (! $user) {
            $this->error('Bu e-posta ile kullanıcı bulunamadı.');

            return self::FAILURE;
        }

        $generated = false;
        $password = (string) $this->option('password');
        if ($password === '') {
            $password = Str::password(14, symbols: false).'#'.random_int(10, 99);
            $generated = true;
        } elseif (mb_strlen($password) < 8) {
            $this->error('Şifre en az 8 karakter olmalı.');

            return self::FAILURE;
        }

        $user->forceFill(['password' => Hash::make($password)])->save();
        $user->tokens()->delete();

        AuditLogger::log('auth.password_reset_by_admin', $user, [], null, $user->id);

        $this->info("Şifre sıfırlandı: {$user->email} (tüm oturumlar kapatıldı).");
        if ($generated) {
            $this->line("Yeni şifre: {$password}");
            $this->warn('Bu şifreyi müşteriye güvenli bir kanaldan iletin ve ilk girişte Hesabım > Şifre değiştir ile değiştirmesini isteyin.');
        }

        return self::SUCCESS;
    }
}
