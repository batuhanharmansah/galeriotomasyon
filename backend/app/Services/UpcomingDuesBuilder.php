<?php

namespace App\Services;

use App\Models\LoanInstallment;
use App\Models\NegotiableInstrument;
use App\Models\Vehicle;
use App\Support\TenantContext;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class UpcomingDuesBuilder
{
    /**
     * Bugünden itibaren $days gün içinde vadesi gelen çek/senet, kredi taksiti
     * ve stok araç uyumluluk tarihlerini (sigorta/kasko/muayene/MTV) birleştirip
     * vade tarihine göre sıralar.
     *
     * @return list<array<string, mixed>>
     */
    public static function build(Carbon $today, int $days = 7, int $limit = 15): array
    {
        $days = max(1, $days);
        $limit = max(1, $limit);
        $end = $today->copy()->addDays($days);
        $todayStr = $today->toDateString();
        $endStr = $end->toDateString();

        $instruments = NegotiableInstrument::query()
            ->where('status', 'pending')
            ->whereBetween('due_date', [$todayStr, $endStr])
            ->orderBy('due_date')
            ->limit($limit)
            ->get();

        $installments = LoanInstallment::query()
            ->whereHas('loan', fn ($q) => $q->where('tenant_id', TenantContext::id()))
            ->whereBetween('due_date', [$todayStr, $endStr])
            ->whereNull('paid_at')
            ->with('loan:id,lender_name')
            ->orderBy('due_date')
            ->limit($limit)
            ->get();

        /** @var Collection<int, array<string, mixed>> $rows */
        $rows = collect();

        foreach ($instruments as $i) {
            $typeLabel = $i->instrument_type === 'promissory_note' ? 'Senet' : 'Çek';
            $rows->push([
                'kind' => 'instrument',
                'id' => $i->id,
                'title' => $typeLabel.' — '.$i->party_name,
                'due_date' => $i->due_date->toDateString(),
                'amount' => round((float) $i->amount, 2),
                'direction' => $i->direction,
            ]);
        }

        foreach ($installments as $ins) {
            $rows->push([
                'kind' => 'loan_installment',
                'id' => $ins->id,
                'title' => 'Kredi taksiti — '.$ins->loan->lender_name,
                'due_date' => $ins->due_date->toDateString(),
                'amount' => round((float) $ins->amount, 2),
                'sequence' => $ins->sequence,
            ]);
        }

        $vehicleFields = [
            ['traffic_insurance_ends_on', 'Trafik sigortası bitiş'],
            ['casco_ends_on', 'Kasko bitiş'],
            ['inspection_valid_until', 'Muayene'],
            ['motor_vehicle_tax_due_on', 'MTV / vergi'],
        ];

        Vehicle::query()
            ->where('status', 'in_stock')
            ->where(function ($q) use ($todayStr, $endStr): void {
                $q->whereBetween('traffic_insurance_ends_on', [$todayStr, $endStr])
                    ->orWhereBetween('casco_ends_on', [$todayStr, $endStr])
                    ->orWhereBetween('inspection_valid_until', [$todayStr, $endStr])
                    ->orWhereBetween('motor_vehicle_tax_due_on', [$todayStr, $endStr]);
            })
            ->orderBy('plate')
            ->limit($limit * 4)
            ->get()
            ->each(function (Vehicle $v) use ($rows, $todayStr, $endStr, $vehicleFields): void {
                foreach ($vehicleFields as [$field, $label]) {
                    $d = $v->{$field};
                    if ($d === null) {
                        continue;
                    }
                    $ds = $d instanceof Carbon ? $d->toDateString() : (string) $d;
                    if ($ds >= $todayStr && $ds <= $endStr) {
                        $rows->push([
                            'kind' => 'vehicle_compliance',
                            'id' => $v->id,
                            'title' => $label.' — '.$v->plate,
                            'due_date' => $ds,
                            'amount' => null,
                        ]);
                    }
                }
            });

        return $rows->sortBy('due_date')->values()->take($limit)->all();
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return list<array<string, mixed>>
     */
    public static function mask(array $rows): array
    {
        return array_map(function (array $row): array {
            if (($row['kind'] ?? '') === 'vehicle_compliance') {
                return $row;
            }
            $row['amount'] = null;

            return $row;
        }, $rows);
    }
}
