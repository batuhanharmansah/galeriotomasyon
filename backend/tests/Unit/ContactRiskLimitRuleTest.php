<?php

namespace Tests\Unit;

use App\Models\Contact;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ContactRiskLimitRuleTest extends TestCase
{
    /**
     * @return array<string, array{0: string|null, 1: float|int|null, 2: float, 3: bool}>
     *                                                                                    [action, limit, prospectiveBalance, expectedBlocked]
     */
    public static function cases(): array
    {
        return [
            'block + over limit' => ['block', 1000, 1000.01, true],
            'block + exactly at limit' => ['block', 1000, 1000.0, false],
            'block + under limit' => ['block', 1000, 10.0, false],
            'warn never blocks' => ['warn', 1000, 99999.0, false],
            'block without limit never blocks' => ['block', null, 99999.0, false],
            'null action never blocks' => [null, 1000, 99999.0, false],
        ];
    }

    #[DataProvider('cases')]
    public function test_would_exceed_blocked_risk_limit(?string $action, float|int|null $limit, float $prospective, bool $expected): void
    {
        $contact = new Contact;
        $contact->risk_limit_action = $action;
        $contact->risk_limit_amount = $limit;

        $this->assertSame($expected, $contact->wouldExceedBlockedRiskLimit($prospective));
    }
}
