<?php

namespace App\Services\Backup;

use Illuminate\Contracts\Process\ProcessResult;
use Illuminate\Database\Connection;
use Illuminate\Support\Facades\Process;

/**
 * MySQL/MariaDB: `mysqldump --single-transaction`.
 *
 * Parola komut satırına YAZILMAZ (ps çıktısında görünür); 0600 izinli geçici
 * `--defaults-extra-file` kullanılır ve iş bitince silinir.
 */
final class MysqlDatabaseDumper implements DatabaseDumper
{
    public function __construct(
        private readonly Connection $connection,
        private readonly string $binary,
        private readonly int $timeoutSeconds,
    ) {}

    public function extension(): string
    {
        return 'sql';
    }

    public function dumpTo(string $targetPath): void
    {
        $config = $this->connection->getConfig();
        $database = (string) ($config['database'] ?? '');

        if ($database === '') {
            throw new BackupException('Veritabanı adı yapılandırılmamış.');
        }

        $optionsFile = $this->writeOptionsFile($config);

        try {
            $result = $this->runDump($optionsFile, $database, $targetPath, withNoTablespaces: true);

            // MariaDB'nin eski mysqldump sürümleri --no-tablespaces bilmez; seçeneksiz yeniden dene.
            if ($result->failed() && str_contains($result->errorOutput(), 'no-tablespaces')) {
                $result = $this->runDump($optionsFile, $database, $targetPath, withNoTablespaces: false);
            }
        } finally {
            @unlink($optionsFile);
        }

        if ($result->failed()) {
            // stderr parola içermez ama yine de kısaltılır.
            $reason = mb_substr(trim($result->errorOutput()), 0, 500);

            throw new BackupException("mysqldump başarısız (çıkış kodu {$result->exitCode()}): {$reason}");
        }

        if (! is_file($targetPath) || filesize($targetPath) === 0) {
            throw new BackupException('mysqldump boş çıktı üretti.');
        }
    }

    private function runDump(string $optionsFile, string $database, string $targetPath, bool $withNoTablespaces): ProcessResult
    {
        $args = [
            $this->binary,
            '--defaults-extra-file='.$optionsFile,
            '--single-transaction',
            '--quick',
            '--routines',
            '--triggers',
            '--default-character-set=utf8mb4',
            '--result-file='.$targetPath,
        ];

        if ($withNoTablespaces) {
            $args[] = '--no-tablespaces'; // PROCESS yetkisi gerektirmeden çalışsın (MySQL 8)
        }

        $args[] = $database;

        return Process::timeout($this->timeoutSeconds)->run($args);
    }

    /** @param  array<string, mixed>  $config */
    private function writeOptionsFile(array $config): string
    {
        $lines = ['[client]'];
        $lines[] = 'user='.$this->quote((string) ($config['username'] ?? ''));
        $lines[] = 'password='.$this->quote((string) ($config['password'] ?? ''));

        if (! empty($config['unix_socket'])) {
            $lines[] = 'socket='.$this->quote((string) $config['unix_socket']);
        } else {
            $host = (string) (is_array($config['host'] ?? null) ? $config['host'][0] : ($config['host'] ?? '127.0.0.1'));
            $lines[] = 'host='.$this->quote($host);
            $lines[] = 'port='.(int) ($config['port'] ?? 3306);
        }

        $path = tempnam(sys_get_temp_dir(), 'galeri-my-');
        if ($path === false) {
            throw new BackupException('Geçici kimlik dosyası oluşturulamadı.');
        }

        chmod($path, 0600);
        file_put_contents($path, implode("\n", $lines)."\n");

        return $path;
    }

    private function quote(string $value): string
    {
        return '"'.str_replace(['\\', '"'], ['\\\\', '\\"'], $value).'"';
    }
}
