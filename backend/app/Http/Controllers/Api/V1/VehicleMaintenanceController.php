<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\TenantScoped;
use App\Models\Vehicle;
use App\Models\VehicleMaintenance;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VehicleMaintenanceController extends Controller
{
    private const SERVICE_TYPES = ['authorized', 'specialist', 'owner', 'other'];
    private const MAINTENANCE_TYPES = [
        'periodic',
        'oil_change',
        'brake',
        'timing_belt',
        'clutch',
        'tire',
        'battery',
        'ac_service',
        'body_paint',
        'electrical',
        'general_checkup',
        'other',
    ];

    public function index(Request $request, Vehicle $vehicle): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $records = $vehicle->maintenanceRecords()->with('treasuryAccount:id,name,type')->get();

        if (! $canFin) {
            $records->each(function ($m): void {
                $m->setAttribute('cost', null);
            });
        }

        return response()->json([
            'data' => $records,
            'total_cost' => $canFin ? (float) $records->sum('cost') : null,
        ]);
    }

    public function store(Request $request, Vehicle $vehicle): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate($this->rules($canFin, 'create'));

        if (! $canFin) {
            unset($data['cost'], $data['treasury_account_id']);
        }

        $record = $vehicle->maintenanceRecords()->create($data);
        AuditLogger::log('vehicle.maintenance.created', $record);

        if (! $canFin) {
            $record->setAttribute('cost', null);
        }

        return response()->json($record->fresh('treasuryAccount'), 201);
    }

    public function update(Request $request, Vehicle $vehicle, VehicleMaintenance $maintenance): JsonResponse
    {
        $this->ensureBelongs($vehicle, $maintenance);
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate($this->rules($canFin, 'update'));

        if (! $canFin) {
            unset($data['cost'], $data['treasury_account_id']);
        }

        $maintenance->update($data);
        AuditLogger::log('vehicle.maintenance.updated', $maintenance, $data);

        $fresh = $maintenance->fresh('treasuryAccount');
        if (! $canFin) {
            $fresh->setAttribute('cost', null);
        }

        return response()->json($fresh);
    }

    public function destroy(Vehicle $vehicle, VehicleMaintenance $maintenance): JsonResponse
    {
        $this->ensureBelongs($vehicle, $maintenance);
        AuditLogger::log('vehicle.maintenance.deleted', $maintenance);
        $maintenance->delete();

        return response()->json(null, 204);
    }

    private function ensureBelongs(Vehicle $vehicle, VehicleMaintenance $maintenance): void
    {
        if ((int) $maintenance->vehicle_id !== (int) $vehicle->id) {
            abort(404);
        }
    }

    /**
     * @return array<string, array<int, string>>
     */
    private function rules(bool $canFin, string $mode): array
    {
        $req = $mode === 'create' ? 'required' : 'sometimes';

        return [
            'performed_at' => [$req, 'date'],
            'km' => ['nullable', 'integer', 'min:0'],
            'service_name' => [$req, 'string', 'max:160'],
            'service_type' => ['nullable', 'string', 'in:'.implode(',', self::SERVICE_TYPES)],
            'maintenance_type' => ['nullable', 'string', 'in:'.implode(',', self::MAINTENANCE_TYPES)],
            'description' => ['nullable', 'string'],
            'cost' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'treasury_account_id' => $canFin ? ['nullable', 'integer', TenantScoped::exists('treasury_accounts')] : ['prohibited'],
            'invoice_no' => ['nullable', 'string', 'max:128'],
            'next_service_due_at' => ['nullable', 'date'],
            'next_service_due_km' => ['nullable', 'integer', 'min:0'],
            'notes' => ['nullable', 'string'],
        ];
    }
}
