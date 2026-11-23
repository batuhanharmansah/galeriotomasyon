<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\TenantScoped;
use App\Models\Vehicle;
use App\Models\VehicleSale;
use App\Services\AuditLogger;
use App\Services\VehicleSaleService;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class VehicleSaleController extends Controller
{
    public function __construct(private readonly VehicleSaleService $service) {}

    public function index(Request $request): JsonResponse
    {
        $q = VehicleSale::query()
            ->with(['vehicle:id,plate,vin', 'contact:id,name', 'treasuryAccount:id,name'])
            ->orderByDesc('sold_at')
            ->orderByDesc('id');

        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $q->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('sale_invoice_no'), [$like])
                    ->orWhereHas('vehicle', fn ($v) => $v->whereRaw(Pagination::likeSql('plate'), [$like]))
                    ->orWhereHas('contact', fn ($c) => $c->whereRaw(Pagination::likeSql('name'), [$like]));
            });
        }

        $perPage = Pagination::perPage($request);
        $canFin = FinancialVisibility::allowed($request);

        return response()->json($q->paginate($perPage)->through(function (VehicleSale $sale) use ($canFin) {
            return $canFin ? $sale : array_merge($sale->toArray(), ['sale_price' => null]);
        }));
    }

    public function show(Request $request, VehicleSale $vehicleSale): JsonResponse
    {
        $vehicleSale->load(['vehicle', 'contact', 'treasuryAccount']);
        if (! FinancialVisibility::allowed($request)) {
            $vehicleSale->setAttribute('sale_price', null);
            $vehicleSale->vehicle?->setAttribute('purchase_price', null);
            $vehicleSale->vehicle?->setAttribute('sale_price', null);
        }

        return response()->json($vehicleSale);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless(FinancialVisibility::allowed($request), 403, 'Satış fiyatı girmek için finansal yetki gerekir.');

        $data = $request->validate([
            'vehicle_id' => ['required', 'integer', TenantScoped::exists('vehicles')],
            'contact_id' => ['nullable', 'integer', TenantScoped::exists('contacts')],
            'treasury_account_id' => ['nullable', 'integer', TenantScoped::exists('treasury_accounts')],
            'sale_price' => ['required', 'numeric', 'min:0.01'],
            'sale_invoice_no' => ['nullable', 'string', 'max:128'],
            'sold_at' => ['required', 'date'],
            'payment_method' => ['nullable', Rule::in(VehicleSale::PAYMENT_METHODS)],
            'notes' => ['nullable', 'string'],
        ]);

        $vehicle = Vehicle::query()->findOrFail($data['vehicle_id']);

        $sale = $this->service->record($vehicle, $data);
        AuditLogger::log('vehicle_sale.created', $sale, [
            'vehicle_id' => $vehicle->id,
            'sale_price' => (float) $sale->sale_price,
        ]);

        return response()->json($sale->fresh()->load(['vehicle:id,plate', 'contact:id,name', 'treasuryAccount:id,name']), 201);
    }

    public function destroy(Request $request, VehicleSale $vehicleSale): JsonResponse
    {
        AuditLogger::log('vehicle_sale.cancelled', $vehicleSale, [
            'vehicle_id' => $vehicleSale->vehicle_id,
            'sale_price' => (float) $vehicleSale->sale_price,
        ]);
        $this->service->cancel($vehicleSale);

        return response()->json(null, 204);
    }
}
