<?php

namespace App\Services;

use App\Models\Tenant;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use ZipArchive;

/**
 * Bir galerinin (tenant) tüm verisini ZIP olarak dışa aktarır (KVKK taşınabilirlik,
 * sözleşme sonu teslimi, destek taleplerinde veri iadesi).
 *
 * ZIP içeriği:
 *  - manifest.json         → kiracı, üretim zamanı (UTC), tablo satır sayıları
 *  - tenant.json           → kiracı kaydı
 *  - members.json          → üyeler (ad, e-posta, unvan; şifre/token YOK)
 *  - data/<tablo>.json     → `tenant_id` sütunu olan tüm tablolar + alt tablolar
 *  - files/...             → (isteğe bağlı) yüklenen belge ve fotoğraflar
 */
class TenantDataExporter
{
    /** Dışa aktarılmayacak tablolar (gizli bilgi veya kullanıcıya özel cihaz verisi). */
    private const EXCLUDED_TABLES = [
        'expo_push_tokens',
        'roles',
        'model_has_roles',
        'model_has_permissions',
        'role_has_permissions',
        'personal_access_tokens',
        'sessions',
        'jobs',
        'failed_jobs',
    ];

    /**
     * `tenant_id` sütunu olmayan alt tablolar: [tablo => [fk sütunu, ana tablo]].
     *
     * @var array<string, array{0: string, 1: string}>
     */
    private const CHILD_TABLES = [
        'loan_installments' => ['loan_id', 'loans'],
        'quote_items' => ['quote_id', 'quotes'],
    ];

    /** Dışa aktarılan her tabloda satır başına çıkartılan sütunlar için gizli alan filtresi. */
    private const REDACTED_COLUMNS = ['password', 'remember_token', 'token'];

    /**
     * @return array{path: string, tables: array<string, int>, files: int}
     */
    public function export(Tenant $tenant, string $zipPath, bool $withFiles = false): array
    {
        $dir = dirname($zipPath);
        if (! is_dir($dir) && ! @mkdir($dir, 0750, true) && ! is_dir($dir)) {
            throw new RuntimeException("Dışa aktarma dizini oluşturulamadı: {$dir}");
        }

        $zip = new ZipArchive;
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException("ZIP dosyası oluşturulamadı: {$zipPath}");
        }

        /** @var list<string> $tempFiles */
        $tempFiles = [];
        $counts = [];
        $fileCount = 0;

        try {
            $zip->addFromString('tenant.json', $this->json($tenant->only([
                'id', 'name', 'slug', 'tax_id', 'address', 'phone', 'currency', 'locale',
                'storage_quota_mb', 'suspended_at', 'trial_ends_at', 'registration_fee_paid_at',
                'registration_fee_amount', 'created_at', 'updated_at',
            ])));

            $members = $tenant->users()->get()->map(fn ($u): array => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'title' => $u->pivot->title,
                'joined_at' => $u->pivot->created_at?->utc()->toIso8601String(),
            ])->values()->all();
            $zip->addFromString('members.json', $this->json($members));
            $counts['members'] = count($members);

            foreach ($this->tenantTables() as $table) {
                $tmp = $this->tempFile($tempFiles);
                $counts[$table] = $this->dumpTable(
                    DB::table($table)->where('tenant_id', $tenant->id)->orderBy('id'),
                    $tmp,
                );
                $zip->addFile($tmp, "data/{$table}.json");
            }

            foreach (self::CHILD_TABLES as $table => [$fk, $parent]) {
                if (! Schema::hasTable($table) || ! Schema::hasTable($parent)) {
                    continue;
                }
                $tmp = $this->tempFile($tempFiles);
                $counts[$table] = $this->dumpTable(
                    DB::table($table)
                        ->whereIn($fk, DB::table($parent)->where('tenant_id', $tenant->id)->select('id'))
                        ->orderBy('id'),
                    $tmp,
                );
                $zip->addFile($tmp, "data/{$table}.json");
            }

            $fileCount = $withFiles ? $this->addFiles($zip, $tenant->id) : 0;

            $zip->addFromString('manifest.json', $this->json([
                'tenant_id' => $tenant->id,
                'generated_at' => now()->utc()->toIso8601String(),
                'format_version' => 1,
                'includes_files' => $withFiles,
                'file_count' => $fileCount,
                'row_counts' => $counts,
            ]));

            if (! $zip->close()) {
                throw new RuntimeException('ZIP dosyası yazılamadı.');
            }
        } finally {
            foreach ($tempFiles as $file) {
                @unlink($file);
            }
        }

        return ['path' => $zipPath, 'tables' => $counts, 'files' => $fileCount];
    }

    /**
     * `tenant_id` sütunu bulunan, dışlanmamış tablolar.
     *
     * @return list<string>
     */
    private function tenantTables(): array
    {
        $tables = [];
        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            if (in_array($table, self::EXCLUDED_TABLES, true) || $table === 'tenants' || $table === 'migrations') {
                continue;
            }
            if (Schema::hasColumn($table, 'tenant_id') && Schema::hasColumn($table, 'id')) {
                $tables[] = $table;
            }
        }
        sort($tables);

        return $tables;
    }

    /**
     * Sorguyu bellek dostu şekilde geçici dosyaya JSON dizisi olarak yazar.
     *
     * @param  Builder  $query
     */
    private function dumpTable($query, string $file): int
    {
        $handle = fopen($file, 'wb');
        if ($handle === false) {
            throw new RuntimeException('Geçici dosya açılamadı.');
        }

        fwrite($handle, '[');
        $first = true;
        $count = 0;

        foreach ($query->cursor() as $row) {
            $data = (array) $row;
            foreach (self::REDACTED_COLUMNS as $col) {
                unset($data[$col]);
            }
            fwrite($handle, ($first ? "\n" : ",\n").json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
            $first = false;
            $count++;
        }

        fwrite($handle, $first ? ']' : "\n]");
        fclose($handle);

        return $count;
    }

    private function addFiles(ZipArchive $zip, int $tenantId): int
    {
        $disk = Storage::disk('public');
        $count = 0;
        foreach (['documents', 'vehicles'] as $root) {
            foreach ($disk->allFiles($root.'/'.$tenantId) as $path) {
                $absolute = $disk->path($path);
                if (is_file($absolute)) {
                    $zip->addFile($absolute, 'files/'.$path);
                    $count++;
                }
            }
        }

        return $count;
    }

    /**
     * @param  list<string>  $tempFiles
     */
    private function tempFile(array &$tempFiles): string
    {
        $path = tempnam(sys_get_temp_dir(), 'galeri-export-');
        if ($path === false) {
            throw new RuntimeException('Geçici dosya oluşturulamadı.');
        }
        $tempFiles[] = $path;

        return $path;
    }

    private function json(mixed $value): string
    {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
    }
}
