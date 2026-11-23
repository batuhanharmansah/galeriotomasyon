<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\NegotiableInstrument;
use App\Models\Vehicle;
use App\Services\DocumentStorage;
use Database\Factories\NegotiableInstrumentFactory;
use Database\Factories\VehicleFactory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApiTestCase;

/**
 * Araç ve çek/senet belge yükleme: MIME/uzantı doğrulaması, boyut limiti, adet limiti, silme.
 */
class DocumentUploadTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(DocumentStorage::DISK);
    }

    /**
     * Her iki belge sahibi için aynı senaryolar çalışır.
     *
     * @return array<string, array{0: string, 1: class-string, 2: class-string, 3: string}>
     *                                                                                      [label, ownerModel, factory, uriPrefix]
     */
    public static function owners(): array
    {
        return [
            'vehicle' => ['vehicle', Vehicle::class, VehicleFactory::class, '/api/v1/vehicles'],
            'instrument' => ['instrument', NegotiableInstrument::class, NegotiableInstrumentFactory::class, '/api/v1/instruments'],
        ];
    }

    /**
     * @param  class-string  $model
     * @param  class-string  $factory
     */
    #[DataProvider('owners')]
    public function test_valid_files_are_stored_under_tenant_scoped_path(string $label, string $model, string $factory, string $uri): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $record = $factory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $response = $this->post("{$uri}/{$record->id}/documents", [
            'documents' => [
                UploadedFile::fake()->create('ruhsat.pdf', 120, 'application/pdf'),
                UploadedFile::fake()->create('on.jpg', 80, 'image/jpeg'),
                UploadedFile::fake()->create('arka.png', 80, 'image/png'),
            ],
        ], ['Accept' => 'application/json'])->assertCreated();

        $this->assertCount(3, $response->json('data'));

        foreach ($response->json('data') as $doc) {
            $this->assertStringStartsWith("documents/{$tenant->id}/", $doc['path']);
            Storage::disk(DocumentStorage::DISK)->assertExists($doc['path']);
            $this->assertSame($tenant->id, $doc['tenant_id']);
        }

        $this->assertDatabaseCount('documents', 3);
        $this->assertDatabaseHas('documents', [
            'tenant_id' => $tenant->id,
            'documentable_type' => $model,
            'documentable_id' => $record->id,
            'mime' => 'application/pdf',
            'original_name' => 'ruhsat.pdf',
        ]);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => "{$label}.document_uploaded"]);
    }

    /**
     * @return array<string, array{0: string, 1: string}>
     */
    public static function invalidFiles(): array
    {
        return [
            'executable' => ['virus.exe', 'application/x-msdownload'],
            'plain text' => ['notlar.txt', 'text/plain'],
            'html' => ['sayfa.html', 'text/html'],
            'php script' => ['shell.php', 'application/x-httpd-php'],
            'pdf extension with text mime' => ['sahte.pdf', 'text/plain'],
            'svg (script riski)' => ['logo.svg', 'image/svg+xml'],
            'zip' => ['arsiv.zip', 'application/zip'],
        ];
    }

    #[DataProvider('invalidFiles')]
    public function test_invalid_mime_or_extension_is_rejected_for_vehicle(string $name, string $mime): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->post("/api/v1/vehicles/{$vehicle->id}/documents", [
            'documents' => [UploadedFile::fake()->create($name, 10, $mime)],
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('documents.0');

        $this->assertDatabaseCount('documents', 0);
        $this->assertSame([], Storage::disk(DocumentStorage::DISK)->allFiles());
    }

    #[DataProvider('invalidFiles')]
    public function test_invalid_mime_or_extension_is_rejected_for_instrument(string $name, string $mime): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $instrument = NegotiableInstrumentFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->post("/api/v1/instruments/{$instrument->id}/documents", [
            'documents' => [UploadedFile::fake()->create($name, 10, $mime)],
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('documents.0');

        $this->assertDatabaseCount('documents', 0);
    }

    public function test_one_invalid_file_rejects_the_whole_batch(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->post("/api/v1/vehicles/{$vehicle->id}/documents", [
            'documents' => [
                UploadedFile::fake()->create('iyi.pdf', 10, 'application/pdf'),
                UploadedFile::fake()->create('kotu.exe', 10, 'application/x-msdownload'),
            ],
        ], ['Accept' => 'application/json'])->assertStatus(422);

        $this->assertDatabaseCount('documents', 0);
        $this->assertSame([], Storage::disk(DocumentStorage::DISK)->allFiles());
    }

    public function test_size_limit_is_enforced(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);
        $limitKb = (int) (DocumentStorage::MAX_SIZE_BYTES / 1024);

        $this->post("/api/v1/vehicles/{$vehicle->id}/documents", [
            'documents' => [UploadedFile::fake()->create('cok-buyuk.pdf', $limitKb + 1, 'application/pdf')],
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('documents.0');
        $this->assertDatabaseCount('documents', 0);

        $this->post("/api/v1/vehicles/{$vehicle->id}/documents", [
            'documents' => [UploadedFile::fake()->create('sinirda.pdf', $limitKb, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertCreated();
        $this->assertDatabaseCount('documents', 1);
    }

    public function test_documents_field_is_required_and_must_be_an_array(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->postJson("/api/v1/vehicles/{$vehicle->id}/documents", [])
            ->assertStatus(422)->assertJsonValidationErrors('documents');
        $this->postJson("/api/v1/vehicles/{$vehicle->id}/documents", ['documents' => 'not-a-file'])
            ->assertStatus(422)->assertJsonValidationErrors('documents');
    }

    public function test_per_vehicle_document_count_limit(): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        for ($i = 0; $i < DocumentStorage::MAX_DOCUMENTS_PER_OWNER; $i++) {
            $vehicle->documents()->create([
                'tenant_id' => $tenant->id,
                'path' => "documents/{$tenant->id}/vehicle/{$vehicle->id}/seed-{$i}.pdf",
                'original_name' => "seed-{$i}.pdf",
                'mime' => 'application/pdf',
                'size_bytes' => 1000,
            ]);
        }
        $this->actingAsMember($owner, $tenant);

        $this->post("/api/v1/vehicles/{$vehicle->id}/documents", [
            'documents' => [UploadedFile::fake()->create('fazla.pdf', 10, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertStatus(422);

        $this->assertDatabaseCount('documents', DocumentStorage::MAX_DOCUMENTS_PER_OWNER);
    }

    /**
     * @param  class-string  $factory
     */
    #[DataProvider('owners')]
    public function test_documents_can_be_listed_and_deleted_with_file_removal(string $label, string $model, string $factory, string $uri): void
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $record = $factory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);
        $base = "{$uri}/{$record->id}/documents";

        $path = $this->post($base, [
            'documents' => [UploadedFile::fake()->create('silinecek.pdf', 10, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertCreated()->json('data.0.path');
        $docId = Document::withoutGlobalScopes()->where('path', $path)->value('id');

        $this->getJson($base)->assertOk()->assertJsonCount(1, 'data');

        $this->deleteJson("{$base}/{$docId}")->assertNoContent();

        $this->assertDatabaseMissing('documents', ['id' => $docId]);
        Storage::disk(DocumentStorage::DISK)->assertMissing($path);
        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => "{$label}.document_deleted"]);
    }

    public function test_document_cannot_be_deleted_through_another_owner_or_tenant(): void
    {
        $tenantA = $this->createTenant();
        $tenantB = $this->createTenant();
        $ownerA = $this->createMember($tenantA, 'owner');
        $ownerB = $this->createMember($tenantB, 'owner');
        $vehicle1 = VehicleFactory::new()->forTenant($tenantA)->create();
        $vehicle2 = VehicleFactory::new()->forTenant($tenantA)->create();

        $this->actingAsMember($ownerA, $tenantA);
        $path = $this->post("/api/v1/vehicles/{$vehicle1->id}/documents", [
            'documents' => [UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertCreated()->json('data.0.path');
        $docId = Document::withoutGlobalScopes()->where('path', $path)->value('id');

        // Aynı kiracıda yanlış araç üzerinden silme.
        $this->deleteJson("/api/v1/vehicles/{$vehicle2->id}/documents/{$docId}")->assertNotFound();

        // Başka kiracı: hem araç hem belge görünmez.
        $this->actingAsMember($ownerB, $tenantB);
        $this->getJson("/api/v1/vehicles/{$vehicle1->id}/documents")->assertNotFound();
        $this->deleteJson("/api/v1/vehicles/{$vehicle1->id}/documents/{$docId}")->assertNotFound();
        $this->post("/api/v1/vehicles/{$vehicle1->id}/documents", [
            'documents' => [UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertNotFound();

        $this->assertDatabaseHas('documents', ['id' => $docId]);
        Storage::disk(DocumentStorage::DISK)->assertExists($path);
        $this->assertDatabaseCount('documents', 1);
    }

    public function test_upload_and_delete_require_manage_permission(): void
    {
        $tenant = $this->createTenant();
        $viewer = $this->createMember($tenant, ['vehicles.view', 'instruments.view']);
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $instrument = NegotiableInstrumentFactory::new()->forTenant($tenant)->create();
        $doc = $vehicle->documents()->create([
            'tenant_id' => $tenant->id, 'path' => 'documents/x.pdf', 'original_name' => 'x.pdf', 'mime' => 'application/pdf', 'size_bytes' => 1,
        ]);
        $this->actingAsMember($viewer, $tenant);

        $this->getJson("/api/v1/vehicles/{$vehicle->id}/documents")->assertOk();
        $this->post("/api/v1/vehicles/{$vehicle->id}/documents", [
            'documents' => [UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertForbidden();
        $this->post("/api/v1/instruments/{$instrument->id}/documents", [
            'documents' => [UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertForbidden();
        $this->deleteJson("/api/v1/vehicles/{$vehicle->id}/documents/{$doc->id}")->assertForbidden();

        $this->assertDatabaseCount('documents', 1);
    }
}
