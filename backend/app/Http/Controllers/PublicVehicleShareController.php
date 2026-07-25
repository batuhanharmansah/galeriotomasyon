<?php

namespace App\Http\Controllers;

use App\Models\Vehicle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicVehicleShareController extends Controller
{
    public function showHtml(string $token)
    {
        $vehicle = $this->findVehicle($token);

        if (! $vehicle) {
            abort(404);
        }

        return response()
            ->view('public.vehicle-share', [
                'data' => $this->sanitize($vehicle, request()),
            ])
            ->header('X-Robots-Tag', 'noindex, nofollow');
    }

    public function showJson(Request $request, string $token): JsonResponse
    {
        $vehicle = $this->findVehicle($token);

        if (! $vehicle) {
            return response()->json(['message' => 'Not found'], 404);
        }

        return response()
            ->json($this->sanitize($vehicle, $request))
            ->header('X-Robots-Tag', 'noindex, nofollow');
    }

    protected function findVehicle(string $token): ?Vehicle
    {
        $token = trim($token);
        if ($token === '' || strlen($token) > 64) {
            return null;
        }

        return Vehicle::query()
            ->where('public_share_token', $token)
            ->whereNotNull('public_share_enabled_at')
            ->with(['photos'])
            ->first();
    }

    protected function sanitize(Vehicle $vehicle, Request $request): array
    {
        $photos = $vehicle->photos->map(fn ($p) => [
            'id' => $p->id,
            'url' => $p->url,
            'original_name' => $p->original_name,
        ])->values();

        return [
            'vehicle' => [
                'plate' => $vehicle->plate,
                'vin' => $vehicle->vin ? $this->maskVin($vehicle->vin) : null,
                'km' => $vehicle->km,
                'status' => $vehicle->status,
                'sale_price' => $vehicle->sale_price !== null ? (float) $vehicle->sale_price : null,
                'purchased_at' => optional($vehicle->purchased_at)?->toDateString(),
                'inspection_valid_until' => optional($vehicle->inspection_valid_until)?->toDateString(),
                'motor_vehicle_tax_due_on' => optional($vehicle->motor_vehicle_tax_due_on)?->toDateString(),
                'traffic_insurance_ends_on' => optional($vehicle->traffic_insurance_ends_on)?->toDateString(),
                'casco_ends_on' => optional($vehicle->casco_ends_on)?->toDateString(),
                'photos' => $photos,
                'condition' => [
                    'accident_record' => $vehicle->accident_record,
                    'chassis_status' => $vehicle->chassis_status,
                    'engine_status' => $vehicle->engine_status,
                    'service_history' => $vehicle->service_history,
                    'key_count' => $vehicle->key_count,
                    'painted_parts_count' => (int) $vehicle->painted_parts_count,
                    'changed_parts_count' => (int) $vehicle->changed_parts_count,
                    'body_condition' => is_array($vehicle->body_condition) ? $vehicle->body_condition : null,
                    'last_expertise_at' => optional($vehicle->last_expertise_at)?->toDateString(),
                    'warranty_expires_on' => optional($vehicle->warranty_expires_on)?->toDateString(),
                ],
            ],
            'shared_at' => optional($vehicle->public_share_enabled_at)?->toIso8601String(),
        ];
    }

    protected function maskVin(string $vin): string
    {
        $len = strlen($vin);
        if ($len <= 4) {
            return str_repeat('•', $len);
        }

        return str_repeat('•', $len - 4).substr($vin, -4);
    }
}
