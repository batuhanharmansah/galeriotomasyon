<?php

namespace Tests\Feature;

use App\Services\Backup\BackupException;
use App\Services\Backup\BackupService;
use App\Services\Backup\SqliteDatabaseDumper;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PDO;
use Tests\TestCase;

/**
 * Gerçek (dosya tabanlı) SQLite ile uçtan uca yedek + geri yükleme provası.
 * RefreshDatabase kullanılmaz: VACUUM transaction içinde çalışamaz.
 */
class BackupDatabaseTest extends TestCase
{
    private string $workDir;

    private string $previousDefault;

    private mixed $previousSqliteDb;

    protected function setUp(): void
    {
        parent::setUp();

        $this->workDir = sys_get_temp_dir().'/galeri-backup-test-'.bin2hex(random_bytes(4));
        mkdir($this->workDir.'/files/photos', 0777, true);

        $this->previousDefault = config('database.default');
        $this->previousSqliteDb = config('database.connections.sqlite.database');

        $dbFile = $this->workDir.'/source.sqlite';
        touch($dbFile);

        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => $dbFile,
            'galeri.backup.path' => $this->workDir.'/backups',
            'galeri.backup.retention_days' => 14,
            'galeri.backup.enabled' => true,
        ]);
        DB::purge('sqlite');

        DB::statement('create table vehicles (id integer primary key, plate text)');
        DB::table('vehicles')->insert(['plate' => '34 ABC 123']);
    }

    protected function tearDown(): void
    {
        DB::purge('sqlite');
        config([
            'database.default' => $this->previousDefault,
            'database.connections.sqlite.database' => $this->previousSqliteDb,
        ]);

        $this->removeDir($this->workDir);

        parent::tearDown();
    }

    public function test_command_creates_restorable_database_backup(): void
    {
        $exit = Artisan::call('galeri:backup-database', ['--no-files' => true]);

        $this->assertSame(0, $exit, Artisan::output());

        $backups = glob($this->workDir.'/backups/galeri-*-db.sqlite.gz');
        $this->assertCount(1, $backups);

        // Geri yükleme provası: aç, boş bir dosyaya yaz, veriyi oku.
        $restored = $this->workDir.'/restored.sqlite';
        file_put_contents($restored, gzdecode((string) file_get_contents($backups[0])));

        $pdo = new PDO('sqlite:'.$restored);
        $plate = $pdo->query('select plate from vehicles')->fetchColumn();

        $this->assertSame('34 ABC 123', $plate);
    }

    public function test_service_archives_uploaded_files(): void
    {
        file_put_contents($this->workDir.'/files/photos/car.jpg', 'fake-image-bytes');

        $service = new BackupService(
            $this->workDir.'/backups',
            $this->workDir.'/files',
            14,
            new SqliteDatabaseDumper(DB::connection('sqlite')),
        );

        $result = $service->run(includeFiles: true, now: CarbonImmutable::parse('2026-11-23 02:30:00', 'UTC'));

        $this->assertNotNull($result->filesArchive);
        $this->assertStringContainsString('galeri-20261123-023000-files.tar.gz', $result->filesArchive);

        // Arşivin gerçek `tar` ile de açılabildiğini (geri yükleme adımı) doğrula.
        $extractDir = $this->workDir.'/extract';
        mkdir($extractDir);
        exec('tar -xzf '.escapeshellarg($result->filesArchive).' -C '.escapeshellarg($extractDir), $out, $code);

        $this->assertSame(0, $code);
        $this->assertSame('fake-image-bytes', file_get_contents($extractDir.'/photos/car.jpg'));
    }

    public function test_rotation_deletes_only_expired_backup_files(): void
    {
        $dir = $this->workDir.'/backups';
        mkdir($dir, 0750, true);

        $old = $dir.'/galeri-20260101-000000-db.sqlite.gz';
        $oldFiles = $dir.'/galeri-20260101-000000-files.tar.gz';
        $recent = $dir.'/galeri-20261120-000000-db.sqlite.gz';
        $unrelated = $dir.'/notes.txt';

        foreach ([$old, $oldFiles, $recent, $unrelated] as $file) {
            file_put_contents($file, 'x');
        }
        touch($old, time() - 20 * 86400);
        touch($oldFiles, time() - 15 * 86400);
        touch($unrelated, time() - 90 * 86400);
        touch($recent, time() - 2 * 86400);

        $service = new BackupService($dir, $this->workDir.'/files', 14, new SqliteDatabaseDumper(DB::connection('sqlite')));
        $deleted = $service->prune();

        sort($deleted);
        $this->assertSame([
            'galeri-20260101-000000-db.sqlite.gz',
            'galeri-20260101-000000-files.tar.gz',
        ], $deleted);
        $this->assertFileExists($recent);
        $this->assertFileExists($unrelated, 'Desene uymayan dosyalara dokunulmamalı.');
    }

    public function test_failure_returns_non_zero_and_leaves_no_partial_files(): void
    {
        // Bellek içi SQLite yedeklenemez -> BackupException
        config(['database.connections.sqlite.database' => ':memory:']);
        DB::purge('sqlite');

        $exit = Artisan::call('galeri:backup-database', ['--no-files' => true]);

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('BAŞARISIZ', Artisan::output());
        $this->assertSame([], glob($this->workDir.'/backups/galeri-*') ?: []);
    }

    public function test_dumper_rejects_in_memory_database(): void
    {
        config(['database.connections.sqlite.database' => ':memory:']);
        DB::purge('sqlite');

        $this->expectException(BackupException::class);

        (new SqliteDatabaseDumper(DB::connection('sqlite')))->dumpTo($this->workDir.'/x.sqlite');
    }

    public function test_disabled_backup_is_a_noop(): void
    {
        config(['galeri.backup.enabled' => false]);

        $this->assertSame(0, Artisan::call('galeri:backup-database'));
        $this->assertDirectoryDoesNotExist($this->workDir.'/backups');
    }

    public function test_scheduler_registers_operational_jobs(): void
    {
        Artisan::call('schedule:list');
        $output = Artisan::output();

        foreach ([
            'galeri:generate-recurring-transactions',
            'galeri:backup-database',
            'galeri:prune-audit-logs',
            'queue:prune-failed',
        ] as $command) {
            $this->assertStringContainsString($command, $output);
        }
    }

    private function removeDir(string $dir): void
    {
        if (! is_dir($dir)) {
            return;
        }

        foreach (array_diff(scandir($dir) ?: [], ['.', '..']) as $item) {
            $path = $dir.'/'.$item;
            is_dir($path) ? $this->removeDir($path) : @unlink($path);
        }

        @rmdir($dir);
    }
}
