<?php

namespace App\Services;

use App\Models\TreasuryAccount;
use App\Models\TreasuryMovement;
use App\Models\Vehicle;
use App\Models\VehicleSale;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class VehicleSaleService
{
    /**
     * @param  array{
     *     contact_id?: int|null,
     *     treasury_account_id?: int|null,
     *     sale_price: float|int|string,
     *     sale_invoice_no?: string|null,
     *     sold_at: string|CarbonInterface,
     *     payment_method?: string|null,
     *     notes?: string|null,
     * }  $data
     */
    public function record(Vehicle $vehicle, array $data): VehicleSale
    {
        if ($vehicle->status !== 'in_stock') {
            throw new RuntimeException('Yalnızca stoktaki araçlar satılabilir.');
        }
        if ($vehicle->sale()->exists()) {
            throw new RuntimeException('Bu aracın zaten aktif bir satış kaydı var.');
        }

        $price = round((float) $data['sale_price'], 2);
        if ($price <= 0) {
            throw new RuntimeException('Satış fiyatı pozitif olmalıdır.');
        }

        $soldAt = $data['sold_at'] instanceof CarbonInterface
            ? $data['sold_at']
            : Carbon::parse($data['sold_at']);

        return DB::transaction(function () use ($vehicle, $data, $price, $soldAt): VehicleSale {
            $sale = VehicleSale::query()->create([
                'tenant_id' => $vehicle->tenant_id,
                'vehicle_id' => $vehicle->id,
                'contact_id' => $data['contact_id'] ?? null,
                'treasury_account_id' => $data['treasury_account_id'] ?? null,
                'sale_price' => $price,
                'sale_invoice_no' => $data['sale_invoice_no'] ?? null,
                'sold_at' => $soldAt,
                'payment_method' => $data['payment_method'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            $vehicle->forceFill([
                'status' => 'sold',
                'sale_price' => $price,
                'sale_invoice_no' => $data['sale_invoice_no'] ?? null,
                'sold_at' => $soldAt,
            ])->save();

            if (! empty($data['treasury_account_id'])) {
                /** @var TreasuryAccount $account */
                $account = TreasuryAccount::query()->findOrFail($data['treasury_account_id']);
                TreasuryMovement::query()->create([
                    'tenant_id' => $account->tenant_id,
                    'treasury_account_id' => $account->id,
                    'occurred_at' => $soldAt,
                    'direction' => 'in',
                    'amount' => $price,
                    'description' => sprintf('Araç satışı — %s', $vehicle->plate),
                    'reference_type' => VehicleSale::class,
                    'reference_id' => $sale->id,
                ]);
                $account->increment('current_balance', $price);
            }

            return $sale;
        });
    }

    public function cancel(VehicleSale $sale): void
    {
        DB::transaction(function () use ($sale): void {
            $movement = TreasuryMovement::query()
                ->where('reference_type', VehicleSale::class)
                ->where('reference_id', $sale->id)
                ->first();

            if ($movement) {
                $account = TreasuryAccount::query()->find($movement->treasury_account_id);
                if ($account) {
                    $signed = $movement->direction === 'in' ? -1 * (float) $movement->amount : (float) $movement->amount;
                    $account->increment('current_balance', $signed);
                }
                $movement->delete();
            }

            $vehicle = $sale->vehicle()->first();
            if ($vehicle) {
                $vehicle->forceFill([
                    'status' => 'in_stock',
                    'sale_price' => null,
                    'sale_invoice_no' => null,
                    'sold_at' => null,
                ])->save();
            }

            $sale->delete();
        });
    }
}
