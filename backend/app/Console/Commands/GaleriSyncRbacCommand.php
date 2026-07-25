<?php

namespace App\Console\Commands;

use App\Models\Tenant;
use App\Services\RbacBootstrapper;
use Illuminate\Console\Command;

class GaleriSyncRbacCommand extends Command
{
    protected $signature = 'galeri:sync-rbac';

    protected $description = 'Genel izinleri ve tüm kiracılar için owner/staff rollerini günceller (yeni izinler sonrası çalıştırın).';

    public function handle(): int
    {
        RbacBootstrapper::syncGlobalPermissions();

        Tenant::query()->orderBy('id')->each(function (Tenant $tenant): void {
            RbacBootstrapper::ensureRolesForTenant((int) $tenant->id);
            $this->line("Kiracı #{$tenant->id} rolleri güncellendi.");
        });

        $this->info('Tamam.');

        return self::SUCCESS;
    }
}
