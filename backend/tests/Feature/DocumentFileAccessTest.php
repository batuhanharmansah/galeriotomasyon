<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Services\DocumentStorage;
use Database\Factories\VehicleFactory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\ApiTestCase;

/**
 * Belgeler özel diskte tutulur; yalnızca liste yanıtındaki süreli imzalı bağlantıyla açılır.
 */
class DocumentFileAccessTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(DocumentStorage::DISK);
        Storage::fake(DocumentStorage::LEGACY_DISK);
    }

    private function uploadDocument(): Document
    {
        $tenant = $this->createTenant();
        $owner = $this->createMember($tenant, 'owner');
        $vehicle = VehicleFactory::new()->forTenant($tenant)->create();
        $this->actingAsMember($owner, $tenant);

        $this->post("/api/v1/vehicles/{$vehicle->id}/documents", [
            'documents' => [UploadedFile::fake()->create('ruhsat.pdf', 10, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertCreated();

        return Document::query()->withoutGlobalScopes()->firstOrFail();
    }

    public function test_documents_are_not_stored_on_the_public_disk(): void
    {
        $doc = $this->uploadDocument();

        Storage::disk(DocumentStorage::DISK)->assertExists($doc->path);
        Storage::disk(DocumentStorage::LEGACY_DISK)->assertMissing($doc->path);
    }

    public function test_listing_returns_a_signed_url_that_streams_the_file_without_auth_header(): void
    {
        $doc = $this->uploadDocument();
        $url = $doc->url;

        $this->assertStringContainsString('signature=', $url);
        $this->assertStringNotContainsString('/storage/', $url);

        $this->app['auth']->forgetGuards();
        $this->withoutHeader('Authorization')->get($url)->assertOk();
    }

    public function test_unsigned_or_tampered_url_is_rejected(): void
    {
        $doc = $this->uploadDocument();

        $this->get("/api/v1/documents/{$doc->id}/file")->assertForbidden();
        $this->get(preg_replace('/signature=[^&]+/', 'signature=bogus', $doc->url))->assertForbidden();

        $other = str_replace("/documents/{$doc->id}/file", '/documents/'.($doc->id + 99).'/file', $doc->url);
        $this->get($other)->assertForbidden();
    }

    public function test_expired_signed_url_is_rejected(): void
    {
        $doc = $this->uploadDocument();
        $url = $doc->url;

        $this->travel(3)->hours();
        $this->get($url)->assertForbidden();
    }

    public function test_legacy_public_disk_documents_are_still_served_via_signed_url(): void
    {
        $doc = $this->uploadDocument();
        Storage::disk(DocumentStorage::LEGACY_DISK)->put('documents/legacy/eski.pdf', '%PDF-1.4 eski');
        $doc->forceFill(['path' => 'documents/legacy/eski.pdf'])->save();

        $this->get($doc->fresh()->url)->assertOk();
    }
}
