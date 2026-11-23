<?php

namespace Tests\Unit;

use App\Support\Pagination;
use Illuminate\Http\Request;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PaginationHelperTest extends TestCase
{
    /**
     * @return array<string, array{0: array<string, mixed>, 1: int}>
     */
    public static function perPageCases(): array
    {
        return [
            'default when missing' => [[], 25],
            'explicit value' => [['per_page' => '40'], 40],
            'clamped to max' => [['per_page' => '5000'], 100],
            'clamped to min (zero)' => [['per_page' => '0'], 1],
            'clamped to min (negative)' => [['per_page' => '-7'], 1],
            'non numeric falls back to default' => [['per_page' => 'abc'], 25],
            'empty falls back to default' => [['per_page' => ''], 25],
        ];
    }

    /**
     * @param  array<string, mixed>  $query
     */
    #[DataProvider('perPageCases')]
    public function test_per_page_is_clamped(array $query, int $expected): void
    {
        $this->assertSame($expected, Pagination::perPage(Request::create('/x', 'GET', $query)));
    }

    public function test_custom_default_is_respected_and_still_clamped(): void
    {
        $this->assertSame(30, Pagination::perPage(Request::create('/x'), 30));
        $this->assertSame(100, Pagination::perPage(Request::create('/x'), 500));
    }

    public function test_search_term_is_trimmed_and_length_limited(): void
    {
        $this->assertNull(Pagination::searchTerm(Request::create('/x')));
        $this->assertNull(Pagination::searchTerm(Request::create('/x', 'GET', ['q' => '   '])));
        $this->assertNull(Pagination::searchTerm(Request::create('/x', 'GET', ['q' => ['a']])));
        $this->assertSame('ahmet', Pagination::searchTerm(Request::create('/x', 'GET', ['q' => '  ahmet '])));
        $this->assertSame(
            Pagination::MAX_SEARCH_LENGTH,
            mb_strlen((string) Pagination::searchTerm(Request::create('/x', 'GET', ['q' => str_repeat('ş', 500)]))),
        );
    }

    public function test_like_pattern_escapes_wildcards(): void
    {
        $this->assertSame('%abc%', Pagination::likePattern('abc'));
        $this->assertSame('%100!%%', Pagination::likePattern('100%'));
        $this->assertSame('%a!_b%', Pagination::likePattern('a_b'));
        $this->assertSame('%wow!!%', Pagination::likePattern('wow!'));
        $this->assertSame("name LIKE ? ESCAPE '!'", Pagination::likeSql('name'));
    }
}
