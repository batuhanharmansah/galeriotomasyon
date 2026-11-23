<?php

namespace Tests\Unit;

use App\Support\AuditPropertySanitizer;
use PHPUnit\Framework\TestCase;

class AuditPropertySanitizerTest extends TestCase
{
    public function test_secrets_are_redacted_and_pii_is_masked(): void
    {
        $clean = AuditPropertySanitizer::sanitize([
            'name' => 'Ahmet Yılmaz',
            'password' => 'Sup3rSecret!',
            'api_token' => 'abc',
            'email' => 'ahmet@example.com',
            'phone' => '05321234567',
            'iban' => 'TR330006100519786457841326',
            'balance' => 1500,
            'nested' => ['new_password' => 'x', 'tc_no' => '12345678901', 'title' => 'Satış'],
        ]);

        $this->assertSame('Ahmet Yılmaz', $clean['name']);
        $this->assertSame(1500, $clean['balance']);
        $this->assertSame(AuditPropertySanitizer::REDACTED, $clean['password']);
        $this->assertSame(AuditPropertySanitizer::REDACTED, $clean['api_token']);
        $this->assertSame('a***@example.com', $clean['email']);
        $this->assertStringEndsWith('67', $clean['phone']);
        $this->assertStringNotContainsString('0532', $clean['phone']);
        $this->assertStringNotContainsString('TR3300', $clean['iban']);
        $this->assertSame(AuditPropertySanitizer::REDACTED, $clean['nested']['new_password']);
        $this->assertStringEndsWith('01', $clean['nested']['tc_no']);
        $this->assertStringNotContainsString('1234567', $clean['nested']['tc_no']);
        $this->assertSame('Satış', $clean['nested']['title']);
    }

    public function test_empty_and_null_pii_values_are_kept_as_is(): void
    {
        $clean = AuditPropertySanitizer::sanitize(['phone' => null, 'email' => '']);

        $this->assertNull($clean['phone']);
        $this->assertSame('', $clean['email']);
    }
}
