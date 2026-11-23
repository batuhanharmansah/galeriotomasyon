<?php

namespace App\Services\Backup;

use Illuminate\Database\Connection;
use Throwable;

/**
 * SQLite: `VACUUM INTO` ile tutarlı anlık kopya; olmazsa (örn. açık transaction) dosya kopyası.
 */
final class SqliteDatabaseDumper implements DatabaseDumper
{
    public function __construct(private readonly Connection $connection) {}

    public function extension(): string
    {
        return 'sqlite';
    }

    public function dumpTo(string $targetPath): void
    {
        $source = (string) $this->connection->getConfig('database');

        if ($source === '' || $source === ':memory:') {
            throw new BackupException('Bellek içi SQLite veritabanı yedeklenemez.');
        }

        if (file_exists($targetPath)) {
            @unlink($targetPath);
        }

        try {
            // Hedef yol SQL literal'i olarak gömülür; tek tırnak kaçırılır.
            $this->connection->statement('VACUUM INTO '."'".str_replace("'", "''", $targetPath)."'");

            return;
        } catch (Throwable) {
            // VACUUM INTO desteklenmiyor / transaction içinde — dosya kopyasına düş.
            @unlink($targetPath);
        }

        if (! is_file($source) || ! @copy($source, $targetPath)) {
            throw new BackupException('SQLite veritabanı dosyası kopyalanamadı.');
        }
    }
}
