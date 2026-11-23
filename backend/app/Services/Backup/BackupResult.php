<?php

namespace App\Services\Backup;

final class BackupResult
{
    /**
     * @param  list<string>  $prunedFiles  rotasyonla silinen dosya adları
     */
    public function __construct(
        public readonly string $databaseFile,
        public readonly int $databaseBytes,
        public readonly ?string $filesArchive,
        public readonly int $filesBytes,
        public readonly array $prunedFiles,
    ) {}
}
