<?php

namespace App\Services\Backup;

/**
 * Port: veritabanının düz (sıkıştırılmamış) bir dökümünü hedef dosyaya yazar.
 * Sıkıştırma ve doğrulama {@see BackupService} içindedir.
 */
interface DatabaseDumper
{
    /** @throws BackupException */
    public function dumpTo(string $targetPath): void;

    /** Sıkıştırma öncesi dosya uzantısı (örn. "sql", "sqlite"). */
    public function extension(): string;
}
