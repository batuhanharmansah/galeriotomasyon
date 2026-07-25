<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class MakeSuperAdminCommand extends Command
{
    protected $signature = 'galeri:make-super-admin {email? : Veritabanında kayıtlı kullanıcı e-postası}';

    protected $description = 'Kullanıcıyı platform süper yöneticisi yapar (/admin erişimi).';

    public function handle(): int
    {
        $email = (string) ($this->argument('email') ?: $this->ask('Süper yönetici yapılacak kullanıcının e-postası'));
        $email = trim($email);
        if ($email === '') {
            $this->error('E-posta boş olamaz.');

            return self::FAILURE;
        }
        $user = User::query()->where('email', $email)->first();
        if (! $user) {
            $this->error("Kullanıcı bulunamadı: {$email}");

            return self::FAILURE;
        }

        $user->forceFill(['is_super_admin' => true])->save();
        $this->info("Tamam: {$email} artık süper yönetici.");

        return self::SUCCESS;
    }
}
