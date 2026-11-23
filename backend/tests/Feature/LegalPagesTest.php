<?php

namespace Tests\Feature;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Herkese açık hukuki taslak sayfaları (KVKK) ve saklama süresi temizliği zamanlaması.
 */
class LegalPagesTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{0: string, 1: string}> */
    public static function pages(): array
    {
        return [
            'gizlilik' => ['/gizlilik', 'Gizlilik Politikası'],
            'kvkk' => ['/kvkk', 'Aydınlatma Metni'],
            'kullanim' => ['/kullanim-kosullari', 'Kullanım Koşulları'],
            'cerez' => ['/cerez', 'Çerez'],
        ];
    }

    #[DataProvider('pages')]
    public function test_legal_page_is_public_and_marked_as_draft(string $uri, string $needle): void
    {
        $this->get($uri)
            ->assertOk()
            ->assertSee('Taslak', false)
            ->assertSee('avukat', false)
            ->assertSee($needle, false)
            ->assertSee(config('galeri.terms_version'), false);
    }

    public function test_login_footer_links_to_legal_pages(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertSee('/gizlilik', false)
            ->assertSee('/kvkk', false)
            ->assertSee('/kullanim-kosullari', false);
    }

    public function test_audit_log_pruning_is_scheduled(): void
    {
        $events = collect(app(Schedule::class)->events())
            ->map(fn ($e) => (string) $e->command)
            ->implode("\n");

        $this->assertStringContainsString('galeri:prune-audit-logs', $events);
    }
}
