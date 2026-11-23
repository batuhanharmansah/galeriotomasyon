<?php

namespace Tests\Feature;

use Database\Factories\ContactFactory;
use Database\Factories\QuoteFactory;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\Support\ApiTestCase;
use ZipArchive;

class ExportTenantCommandTest extends ApiTestCase
{
    private string $zipPath = '';

    protected function tearDown(): void
    {
        if ($this->zipPath !== '' && is_file($this->zipPath)) {
            @unlink($this->zipPath);
        }
        parent::tearDown();
    }

    public function test_exports_only_the_requested_tenant_as_zip_without_secrets(): void
    {
        $tenant = $this->createTenant(['name' => 'Dışa Aktarılan']);
        $other = $this->createTenant(['name' => 'Başka Galeri']);
        $owner = $this->createMember($tenant, 'owner', ['email' => 'owner@example.test', 'password' => Hash::make('secret-pass-123')]);
        $this->createMember($other, 'owner', ['email' => 'other@example.test']);

        ContactFactory::new()->create(['tenant_id' => $tenant->id, 'name' => 'Ahmet Müşteri']);
        ContactFactory::new()->create(['tenant_id' => $other->id, 'name' => 'Gizli Başka Müşteri']);
        $owner->expoPushTokens()->create(['token' => 'ExponentPushToken[secret-token]', 'tenant_id' => $tenant->id]);

        $this->zipPath = sys_get_temp_dir().'/galeri-export-test-'.uniqid().'.zip';

        $this->artisan('galeri:export-tenant', ['id' => $tenant->id, '--path' => $this->zipPath])
            ->assertSuccessful();

        $this->assertFileExists($this->zipPath);
        $zip = new ZipArchive;
        $this->assertTrue($zip->open($this->zipPath) === true);

        $manifest = json_decode($zip->getFromName('manifest.json'), true);
        $this->assertSame($tenant->id, $manifest['tenant_id']);
        $this->assertSame(1, $manifest['row_counts']['contacts']);

        $contacts = json_decode($zip->getFromName('data/contacts.json'), true);
        $this->assertCount(1, $contacts);
        $this->assertSame('Ahmet Müşteri', $contacts[0]['name']);

        $all = '';
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $all .= $zip->getFromIndex($i);
        }
        $this->assertStringNotContainsString('Gizli Başka Müşteri', $all);
        $this->assertStringNotContainsString('other@example.test', $all);
        $this->assertStringNotContainsString('secret-token', $all);
        $this->assertStringNotContainsString('secret-pass-123', $all);
        $this->assertStringNotContainsString($owner->password, $all);
        $this->assertFalse($zip->locateName('data/expo_push_tokens.json'));
        $zip->close();

        $this->assertDatabaseHas('audit_logs', ['tenant_id' => $tenant->id, 'action' => 'tenant.exported']);
    }

    public function test_child_tables_without_tenant_id_are_included(): void
    {
        $tenant = $this->createTenant();
        $quote = QuoteFactory::new()->create(['tenant_id' => $tenant->id]);
        DB::table('quote_items')->insert([
            'quote_id' => $quote->id,
            'description' => 'Kalem 1',
            'quantity' => 1,
            'unit_price' => 100,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->zipPath = sys_get_temp_dir().'/galeri-export-test-'.uniqid().'.zip';
        $this->artisan('galeri:export-tenant', ['id' => $tenant->id, '--path' => $this->zipPath])->assertSuccessful();

        $zip = new ZipArchive;
        $zip->open($this->zipPath);
        $items = json_decode($zip->getFromName('data/quote_items.json'), true);
        $zip->close();

        $this->assertCount(1, $items);
        $this->assertSame('Kalem 1', $items[0]['description']);
    }

    public function test_unknown_tenant_fails(): void
    {
        $this->artisan('galeri:export-tenant', ['id' => 999999])->assertFailed();
    }
}
