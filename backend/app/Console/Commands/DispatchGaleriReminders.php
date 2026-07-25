<?php

namespace App\Console\Commands;

use App\Models\LoanInstallment;
use App\Models\NegotiableInstrument;
use App\Models\ScheduledReminder;
use App\Models\Tenant;
use App\Models\Vehicle;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

class DispatchGaleriReminders extends Command
{
    protected $signature = 'galeri:dispatch-reminders';

    protected $description = 'Create reminder rows for upcoming dues and notify users (email + Expo push).';

    public function handle(): int
    {
        $this->syncInstrumentReminders();
        $this->syncLoanReminders();
        $this->syncVehicleComplianceReminders();
        $this->sendDueReminders();

        return self::SUCCESS;
    }

    private function syncInstrumentReminders(): void
    {
        NegotiableInstrument::query()
            ->where('status', 'pending')
            ->whereBetween('due_date', [now()->toDateString(), now()->addDays(7)->toDateString()])
            ->each(function (NegotiableInstrument $i): void {
                ScheduledReminder::query()->firstOrCreate(
                    [
                        'tenant_id' => $i->tenant_id,
                        'reminder_type' => 'negotiable_instrument_due',
                        'remindable_type' => $i::class,
                        'remindable_id' => $i->id,
                    ],
                    [
                        'channel' => 'both',
                        'due_at' => $i->due_date->startOfDay(),
                        'notify_at' => $i->due_date->copy()->subDays(2)->startOfDay(),
                    ],
                );
            });
    }

    private function syncLoanReminders(): void
    {
        LoanInstallment::query()
            ->whereNull('paid_at')
            ->whereBetween('due_date', [now()->toDateString(), now()->addDays(7)->toDateString()])
            ->each(function (LoanInstallment $inst): void {
                $loan = $inst->loan;
                ScheduledReminder::query()->firstOrCreate(
                    [
                        'tenant_id' => $loan->tenant_id,
                        'reminder_type' => 'loan_installment_due',
                        'remindable_type' => $inst::class,
                        'remindable_id' => $inst->id,
                    ],
                    [
                        'channel' => 'both',
                        'due_at' => $inst->due_date->startOfDay(),
                        'notify_at' => $inst->due_date->copy()->subDays(2)->startOfDay(),
                    ],
                );
            });
    }

    /**
     * Stoktaki araçlar için trafik sigortası, kasko, muayene ve MTV hatırlatmaları.
     */
    private function syncVehicleComplianceReminders(): void
    {
        $notifyDays = max(1, (int) config('galeri.reminder_notify_days_before', 14));
        $horizon = max(30, (int) config('galeri.vehicle_reminder_horizon_days', 120));

        Vehicle::query()
            ->withoutGlobalScopes()
            ->where('status', 'in_stock')
            ->each(function (Vehicle $v) use ($notifyDays, $horizon): void {
                $this->syncVehicleDateReminder($v, 'vehicle_traffic_insurance_end', $v->traffic_insurance_ends_on, $notifyDays, $horizon);
                $this->syncVehicleDateReminder($v, 'vehicle_casco_end', $v->casco_ends_on, $notifyDays, $horizon);
                $this->syncVehicleDateReminder($v, 'vehicle_inspection_due', $v->inspection_valid_until, $notifyDays, $horizon);
                $this->syncVehicleDateReminder($v, 'vehicle_mtv_due', $v->motor_vehicle_tax_due_on, $notifyDays, $horizon);
            });
    }

    private function syncVehicleDateReminder(
        Vehicle $vehicle,
        string $reminderType,
        mixed $dueDate,
        int $notifyDaysBefore,
        int $horizonDays,
    ): void {
        $key = [
            'tenant_id' => $vehicle->tenant_id,
            'reminder_type' => $reminderType,
            'remindable_type' => Vehicle::class,
            'remindable_id' => $vehicle->id,
        ];

        if ($dueDate === null) {
            ScheduledReminder::query()->withoutGlobalScopes()->where($key)->delete();

            return;
        }

        $due = $dueDate instanceof Carbon ? $dueDate->copy()->startOfDay() : Carbon::parse($dueDate)->startOfDay();

        if ($due->isPast()) {
            ScheduledReminder::query()->withoutGlobalScopes()->where($key)->delete();

            return;
        }

        if ($due->gt(now()->addDays($horizonDays))) {
            ScheduledReminder::query()->withoutGlobalScopes()->where($key)->delete();

            return;
        }

        $notifyAt = $due->copy()->subDays($notifyDaysBefore);
        if ($notifyAt->lt(now()->startOfDay())) {
            $notifyAt = now()->copy()->startOfDay();
        }

        $reminder = ScheduledReminder::query()->withoutGlobalScopes()->firstOrNew($key);

        $dueChanged = $reminder->exists
            && $reminder->due_at
            && ! $reminder->due_at->copy()->startOfDay()->equalTo($due);

        $reminder->fill([
            'channel' => 'both',
            'due_at' => $due,
            'notify_at' => $notifyAt,
        ]);

        if (! $reminder->exists || $dueChanged) {
            $reminder->sent_at = null;
        }

        $reminder->save();
    }

    private function sendDueReminders(): void
    {
        ScheduledReminder::query()
            ->withoutGlobalScopes()
            ->whereNull('sent_at')
            ->where('notify_at', '<=', now())
            ->with('remindable')
            ->each(function (ScheduledReminder $r): void {
                $tenant = Tenant::query()->find($r->tenant_id);
                if (! $tenant) {
                    return;
                }

                [$subject, $body] = $this->reminderMessage($r);

                $emails = $tenant->users()->pluck('email')->filter()->values()->all();

                foreach ($emails as $email) {
                    try {
                        Mail::raw($body, function ($message) use ($email, $subject): void {
                            $message->to($email)->subject($subject);
                        });
                    } catch (\Throwable) {
                        // Mail may be unconfigured in dev
                    }
                }

                $tokens = $tenant->users()
                    ->with('expoPushTokens')
                    ->get()
                    ->flatMap(fn ($u) => $u->expoPushTokens->pluck('token'))
                    ->unique()
                    ->values()
                    ->all();

                if ($tokens !== []) {
                    Http::acceptJson()->post('https://exp.host/--/api/v2/push/send', [
                        'messages' => array_map(fn (string $t) => [
                            'to' => $t,
                            'title' => $subject,
                            'body' => $body,
                            'sound' => 'default',
                        ], $tokens),
                    ]);
                }

                $r->forceFill(['sent_at' => now()])->save();
            });
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function reminderMessage(ScheduledReminder $r): array
    {
        $plate = '';
        if ($r->remindable instanceof Vehicle) {
            $plate = ' Plaka: '.$r->remindable->plate.'.';
        }

        $dueStr = $r->due_at ? $r->due_at->toDateString() : '';

        return match ($r->reminder_type) {
            'vehicle_traffic_insurance_end' => [
                'Galeri: Trafik sigortası bitişi yaklaşıyor',
                'Stoktaki bir aracın trafik sigortası bitiş tarihi: '.$dueStr.'.'.$plate,
            ],
            'vehicle_casco_end' => [
                'Galeri: Kasko bitişi yaklaşıyor',
                'Stoktaki bir aracın kasko poliçe bitiş tarihi: '.$dueStr.'.'.$plate,
            ],
            'vehicle_inspection_due' => [
                'Galeri: Muayene tarihi yaklaşıyor',
                'Araç muayenesi (geçerlilik) tarihi: '.$dueStr.'.'.$plate,
            ],
            'vehicle_mtv_due' => [
                'Galeri: MTV / vergi hatırlatması',
                'Motorlu taşıtlar vergisi veya kayıtlı vergi hatırlatma tarihi: '.$dueStr.'.'.$plate,
            ],
            'negotiable_instrument_due' => [
                'Galeri: Çek/senet vadesi',
                'Vadesi yaklaşan bir çek veya senet kaydı var. Vade: '.$dueStr.'.',
            ],
            'loan_installment_due' => [
                'Galeri: Kredi taksiti',
                'Ödenmemiş bir kredi taksidinin vadesi yaklaşıyor. Vade: '.$dueStr.'.',
            ],
            default => [
                'Galeri hatırlatma',
                'Kayıt #'.$r->remindable_id.' için tarih yaklaşıyor ('.$r->reminder_type.'). Vade: '.$dueStr.'.',
            ],
        };
    }
}
