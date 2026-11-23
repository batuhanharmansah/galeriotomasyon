<?php

namespace App\Services\Backup;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Phar;
use PharData;
use Throwable;

/**
 * Veritabanı + yüklenen dosyaların (storage/app/public) yedeğini alır ve rotasyon uygular.
 *
 * Çıktı (hepsi UTC zaman damgalı):
 *   galeri-YYYYMMDD-HHMMSS-db.sql.gz | -db.sqlite.gz
 *   galeri-YYYYMMDD-HHMMSS-files.tar.gz
 */
class BackupService
{
    /** Rotasyonun yalnızca bu desene uyan dosyalara dokunmasını sağlar. */
    private const BACKUP_FILE_PATTERN = '/^galeri-\d{8}-\d{6}-(db\.(sql|sqlite)\.gz|files\.tar\.gz)$/';

    /**
     * @param  string  $backupDir  yedek dizini
     * @param  string  $filesDir  arşivlenecek dizin (storage/app/public)
     */
    public function __construct(
        private readonly string $backupDir,
        private readonly string $filesDir,
        private readonly int $retentionDays,
        private readonly DatabaseDumper $dumper,
    ) {}

    public static function fromConfig(): self
    {
        $connection = DB::connection();
        $cfg = (array) config('galeri.backup');

        $dumper = match ($connection->getDriverName()) {
            'mysql', 'mariadb' => new MysqlDatabaseDumper(
                $connection,
                (string) $cfg['mysqldump_binary'],
                (int) $cfg['process_timeout'],
            ),
            'sqlite' => new SqliteDatabaseDumper($connection),
            default => throw new BackupException(
                "Desteklenmeyen veritabanı sürücüsü: {$connection->getDriverName()}"
            ),
        };

        return new self(
            (string) $cfg['path'],
            storage_path('app/public'),
            (int) $cfg['retention_days'],
            $dumper,
        );
    }

    /**
     * @throws BackupException
     */
    public function run(bool $includeFiles = true, ?CarbonImmutable $now = null): BackupResult
    {
        $stamp = ($now ?? CarbonImmutable::now('UTC'))->setTimezone('UTC')->format('Ymd-His');

        $this->ensureBackupDir();

        $created = [];

        try {
            $dbFile = $this->backupDir.DIRECTORY_SEPARATOR."galeri-{$stamp}-db.{$this->dumper->extension()}.gz";
            $this->backupDatabase($dbFile);
            $created[] = $dbFile;

            $filesArchive = null;
            if ($includeFiles) {
                $filesArchive = $this->backupFiles($stamp);
                if ($filesArchive !== null) {
                    $created[] = $filesArchive;
                }
            }
        } catch (Throwable $e) {
            // Yarım kalan set bırakılmaz: rotasyon eski yedekleri silerken "tek parçalı" set oluşmasın.
            foreach ($created as $path) {
                @unlink($path);
            }

            throw $e instanceof BackupException ? $e : new BackupException($e->getMessage(), 0, $e);
        }

        return new BackupResult(
            databaseFile: $dbFile,
            databaseBytes: (int) filesize($dbFile),
            filesArchive: $filesArchive,
            filesBytes: $filesArchive !== null ? (int) filesize($filesArchive) : 0,
            prunedFiles: $this->prune(),
        );
    }

    /**
     * Saklama süresini aşan yedek dosyalarını siler.
     *
     * @return list<string> silinen dosya adları
     */
    public function prune(?CarbonImmutable $now = null): array
    {
        if (! is_dir($this->backupDir)) {
            return [];
        }

        $cutoff = ($now ?? CarbonImmutable::now('UTC'))->subDays($this->retentionDays)->getTimestamp();
        $deleted = [];

        foreach (scandir($this->backupDir) ?: [] as $name) {
            if (! preg_match(self::BACKUP_FILE_PATTERN, $name)) {
                continue;
            }

            $path = $this->backupDir.DIRECTORY_SEPARATOR.$name;
            if (is_file($path) && filemtime($path) < $cutoff && @unlink($path)) {
                $deleted[] = $name;
            }
        }

        return $deleted;
    }

    private function ensureBackupDir(): void
    {
        if (! is_dir($this->backupDir) && ! @mkdir($this->backupDir, 0750, true) && ! is_dir($this->backupDir)) {
            throw new BackupException('Yedek dizini oluşturulamadı.');
        }

        if (! is_writable($this->backupDir)) {
            throw new BackupException('Yedek dizinine yazılamıyor.');
        }
    }

    private function backupDatabase(string $finalGzPath): void
    {
        $raw = $finalGzPath.'.raw';

        try {
            $this->dumper->dumpTo($raw);
            $this->gzipFile($raw, $finalGzPath);
        } finally {
            @unlink($raw);
        }

        $this->assertGzipReadable($finalGzPath);
    }

    private function backupFiles(string $stamp): ?string
    {
        if (! is_dir($this->filesDir) || $this->isDirEmpty($this->filesDir)) {
            return null;
        }

        $tar = $this->backupDir.DIRECTORY_SEPARATOR."galeri-{$stamp}-files.tar";
        $tarGz = $tar.'.gz';

        try {
            $archive = new PharData($tar);
            $archive->buildFromDirectory($this->filesDir);
            $archive->compress(Phar::GZ);
            unset($archive);
        } catch (Throwable $e) {
            @unlink($tarGz);
            throw new BackupException('Dosya arşivi oluşturulamadı: '.$e->getMessage(), 0, $e);
        } finally {
            @unlink($tar);
        }

        $this->assertGzipReadable($tarGz);

        return $tarGz;
    }

    private function gzipFile(string $source, string $destination): void
    {
        $in = @fopen($source, 'rb');
        $out = @gzopen($destination, 'wb6');

        if ($in === false || $out === false) {
            throw new BackupException('Döküm dosyası sıkıştırılamadı.');
        }

        try {
            while (! feof($in)) {
                $chunk = fread($in, 1024 * 1024);
                if ($chunk === false || ($chunk !== '' && gzwrite($out, $chunk) === false)) {
                    throw new BackupException('Sıkıştırma sırasında yazma hatası.');
                }
            }
        } finally {
            fclose($in);
            gzclose($out);
        }
    }

    /** Dosyayı sonuna kadar okuyarak gzip bütünlüğünü (CRC) doğrular. */
    private function assertGzipReadable(string $path): void
    {
        $handle = @gzopen($path, 'rb');
        if ($handle === false) {
            throw new BackupException('Yedek doğrulanamadı: dosya açılamıyor.');
        }

        $bytes = 0;
        try {
            while (! gzeof($handle)) {
                $chunk = gzread($handle, 1024 * 1024);
                if ($chunk === false) {
                    throw new BackupException('Yedek doğrulanamadı: gzip okuma hatası.');
                }
                $bytes += strlen($chunk);
            }
        } finally {
            gzclose($handle);
        }

        if ($bytes === 0) {
            throw new BackupException('Yedek doğrulanamadı: içerik boş.');
        }
    }

    private function isDirEmpty(string $dir): bool
    {
        $entries = array_diff(scandir($dir) ?: [], ['.', '..']);

        return $entries === [];
    }
}
