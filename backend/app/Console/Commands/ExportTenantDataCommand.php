<?php

namespace App\Console\Commands;

use App\Models\Tenant;
use App\Services\AuditLogger;
use App\Services\TenantDataExporter;
use Illuminate\Console\Command;

class ExportTenantDataCommand extends Command
{
    protected $signature = 'galeri:export-tenant
        {id : Dışa aktarılacak galerinin (tenant) ID\'si}
        {--path= : Çıktı ZIP dosyası (varsayılan: storage/app/exports/tenant-ID-YYYYMMDD-HHMMSS.zip)}
        {--with-files : Yüklenen belge ve fotoğrafları da ZIP\'e ekle}';

    protected $description = 'Bir galerinin tüm verisini ZIP (JSON dosyaları) olarak dışa aktarır (KVKK taşınabilirlik / veri iadesi).';

    public function handle(TenantDataExporter $exporter): int
    {
        $tenant = Tenant::query()->find((int) $this->argument('id'));
        if (! $tenant) {
            $this->error('Galeri bulunamadı.');

            return self::FAILURE;
        }

        $path = (string) ($this->option('path') ?: storage_path(sprintf(
            'app/exports/tenant-%d-%s.zip',
            $tenant->id,
            now()->utc()->format('Ymd-His'),
        )));

        $result = $exporter->export($tenant, $path, (bool) $this->option('with-files'));

        AuditLogger::log('tenant.exported', null, [
            'rows' => array_sum($result['tables']),
            'files' => $result['files'],
            'source' => 'artisan',
        ], (int) $tenant->id, null);

        $this->info("Dışa aktarıldı: {$result['path']}");
        foreach ($result['tables'] as $table => $count) {
            $this->line(sprintf('  %-28s %d', $table, $count));
        }
        if ($result['files'] > 0) {
            $this->line("  dosyalar: {$result['files']}");
        }
        $this->warn('Dosya kişisel veri içerir; güvenli iletin ve iş bittiğinde silin.');

        return self::SUCCESS;
    }
}
