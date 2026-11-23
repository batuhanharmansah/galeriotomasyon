<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Vehicle;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VehicleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = Vehicle::query()->orderByDesc('id');
        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }
        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $q->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('plate'), [$like])
                    ->orWhereRaw(Pagination::likeSql('vin'), [$like]);
            });
        }

        $perPage = Pagination::perPage($request);

        $canFin = FinancialVisibility::allowed($request);

        return response()->json($q->paginate($perPage)->through(function (Vehicle $vehicle) use ($canFin) {
            if ($canFin) {
                return $vehicle;
            }

            return array_merge($vehicle->toArray(), [
                'purchase_price' => null,
                'sale_price' => null,
            ]);
        }));
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate($this->validationRules($canFin, 'create'));

        if (! $canFin) {
            $data['purchase_price'] = 0;
        }

        $data['status'] = 'in_stock';
        $data['sale_price'] = null;
        $data['sale_invoice_no'] = null;
        $data['sold_at'] = null;

        $data = $this->normalizeBodyCondition($data);

        $vehicle = Vehicle::query()->create($data);
        if (array_key_exists('body_condition', $data)) {
            $vehicle->recomputeBodyCondition();
            $vehicle->save();
        }
        AuditLogger::log('vehicle.created', $vehicle);

        if (! $canFin) {
            $vehicle->setAttribute('purchase_price', null);
            $vehicle->setAttribute('sale_price', null);
        }

        return response()->json($vehicle, 201);
    }

    public function show(Request $request, Vehicle $vehicle): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $vehicle->load([
            'expenses.category',
            'expenses.treasuryAccount:id,name,type',
            'photos',
            'documents',
            'sale.contact:id,name,type,phone,email',
            'sale.treasuryAccount:id,name,type',
            'maintenanceRecords.treasuryAccount:id,name,type',
        ]);
        $computedProfit = $canFin ? $vehicle->computedProfit() : null;
        $expenseTotal = $canFin ? (float) $vehicle->expenses()->sum('amount') : null;
        if (! $canFin) {
            $vehicle->setAttribute('purchase_price', null);
            $vehicle->setAttribute('sale_price', null);
            $vehicle->expenses->each(function ($e): void {
                $e->setAttribute('amount', null);
            });
            if ($vehicle->sale) {
                $vehicle->sale->setAttribute('sale_price', null);
            }
            $vehicle->maintenanceRecords->each(function ($m): void {
                $m->setAttribute('cost', null);
            });
        }

        $maintenanceTotal = $canFin
            ? (float) $vehicle->maintenanceRecords->sum('cost')
            : null;

        return response()->json([
            'vehicle' => $vehicle,
            'computed_profit' => $computedProfit,
            'expense_total' => $expenseTotal,
            'maintenance_total' => $maintenanceTotal,
            'share' => [
                'enabled' => (bool) $vehicle->public_share_token,
                'token' => $vehicle->public_share_token,
                'url' => $vehicle->publicShareUrl(),
                'enabled_at' => $vehicle->public_share_enabled_at?->toIso8601String(),
            ],
        ]);
    }

    public function update(Request $request, Vehicle $vehicle): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate($this->validationRules($canFin, 'update'));

        $data = $this->normalizeBodyCondition($data);

        $vehicle->fill($data);
        if (array_key_exists('body_condition', $data)) {
            $vehicle->recomputeBodyCondition();
        }
        $vehicle->save();
        AuditLogger::log('vehicle.updated', $vehicle, $data);

        $fresh = $vehicle->fresh();
        if (! FinancialVisibility::allowed($request)) {
            $fresh->setAttribute('purchase_price', null);
            $fresh->setAttribute('sale_price', null);
        }

        return response()->json($fresh);
    }

    public function destroy(Vehicle $vehicle): JsonResponse
    {
        AuditLogger::log('vehicle.deleted', $vehicle);
        $vehicle->delete();

        return response()->json(null, 204);
    }

    /**
     * @return array<string, array<int, string>>
     */
    private function validationRules(bool $canFin, string $mode): array
    {
        $plateRule = $mode === 'create'
            ? ['required', 'string', 'max:32']
            : ['sometimes', 'string', 'max:32'];
        $priceRule = $canFin
            ? ($mode === 'create' ? ['required', 'numeric', 'min:0'] : ['sometimes', 'numeric', 'min:0'])
            : ['prohibited'];

        $accident = ['none', 'minor', 'major', 'unknown'];
        $chassis = ['original', 'replaced', 'damaged', 'unknown'];
        $engine = ['original', 'overhaul', 'replaced', 'unknown'];
        $serviceHistory = ['authorized', 'mixed', 'specialist', 'unknown'];
        $bodyStates = ['original', 'painted', 'local_paint', 'replaced', 'damaged'];

        $rules = [
            'plate' => $plateRule,
            'vin' => ['nullable', 'string', 'max:64'],
            'km' => ['nullable', 'integer', 'min:0'],
            'purchase_invoice_no' => ['nullable', 'string', 'max:128'],
            'purchase_price' => $priceRule,
            'purchased_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
            'traffic_insurance_company' => ['nullable', 'string', 'max:128'],
            'traffic_insurance_policy_no' => ['nullable', 'string', 'max:128'],
            'traffic_insurance_starts_on' => ['nullable', 'date'],
            'traffic_insurance_ends_on' => ['nullable', 'date'],
            'casco_company' => ['nullable', 'string', 'max:128'],
            'casco_policy_no' => ['nullable', 'string', 'max:128'],
            'casco_starts_on' => ['nullable', 'date'],
            'casco_ends_on' => ['nullable', 'date'],
            'inspection_valid_until' => ['nullable', 'date'],
            'motor_vehicle_tax_due_on' => ['nullable', 'date'],
            'damage_record' => ['nullable', 'numeric', 'min:0'],
            'accident_record' => ['nullable', 'string', 'in:'.implode(',', $accident)],
            'chassis_status' => ['nullable', 'string', 'in:'.implode(',', $chassis)],
            'engine_status' => ['nullable', 'string', 'in:'.implode(',', $engine)],
            'service_history' => ['nullable', 'string', 'in:'.implode(',', $serviceHistory)],
            'key_count' => ['nullable', 'integer', 'min:0', 'max:10'],
            'body_condition' => ['nullable', 'array'],
            'body_condition.*' => ['nullable', 'string', 'in:'.implode(',', $bodyStates)],
            'last_expertise_at' => ['nullable', 'date'],
            'last_expertise_company' => ['nullable', 'string', 'max:128'],
            'last_expertise_report_no' => ['nullable', 'string', 'max:64'],
            'warranty_expires_on' => ['nullable', 'date'],
        ];

        if ($mode === 'update') {
            $rules['sale_price'] = ['prohibited'];
            $rules['sale_invoice_no'] = ['prohibited'];
            $rules['status'] = ['prohibited'];
            $rules['sold_at'] = ['prohibited'];
        }

        return $rules;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function normalizeBodyCondition(array $data): array
    {
        if (! array_key_exists('body_condition', $data)) {
            return $data;
        }
        $value = $data['body_condition'];
        if (! is_array($value)) {
            $data['body_condition'] = null;

            return $data;
        }
        $clean = [];
        foreach ($value as $panel => $state) {
            $panelKey = is_string($panel) ? trim($panel) : '';
            if ($panelKey === '' || ! is_string($state) || $state === '') {
                continue;
            }
            $clean[$panelKey] = $state;
        }
        $data['body_condition'] = $clean === [] ? null : $clean;

        return $data;
    }
}
