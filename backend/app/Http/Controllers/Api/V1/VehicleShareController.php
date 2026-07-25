<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Vehicle;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class VehicleShareController extends Controller
{
    public function show(Vehicle $vehicle): JsonResponse
    {
        return response()->json($this->payload($vehicle));
    }

    public function store(Request $request, Vehicle $vehicle): JsonResponse
    {
        $rotate = (bool) $request->boolean('rotate');

        if ($rotate || ! $vehicle->public_share_token) {
            $vehicle->public_share_token = $this->generateToken();
        }
        $vehicle->public_share_enabled_at = now();
        $vehicle->save();

        AuditLogger::log($rotate ? 'vehicle.share.rotated' : 'vehicle.share.enabled', $vehicle);

        return response()->json($this->payload($vehicle), 201);
    }

    public function destroy(Vehicle $vehicle): JsonResponse
    {
        $vehicle->public_share_token = null;
        $vehicle->public_share_enabled_at = null;
        $vehicle->save();

        AuditLogger::log('vehicle.share.disabled', $vehicle);

        return response()->json($this->payload($vehicle));
    }

    protected function payload(Vehicle $vehicle): array
    {
        $enabled = (bool) $vehicle->public_share_token;

        return [
            'enabled' => $enabled,
            'token' => $enabled ? $vehicle->public_share_token : null,
            'url' => $enabled ? $vehicle->publicShareUrl() : null,
            'enabled_at' => $vehicle->public_share_enabled_at?->toIso8601String(),
        ];
    }

    protected function generateToken(): string
    {
        do {
            $token = Str::lower(Str::random(32));
        } while (Vehicle::query()->where('public_share_token', $token)->exists());

        return $token;
    }
}
