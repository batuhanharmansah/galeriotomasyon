<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Vehicle;
use App\Models\VehiclePhoto;
use App\Services\AuditLogger;
use App\Services\VehiclePhotoStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VehiclePhotoController extends Controller
{
    public function index(Vehicle $vehicle): JsonResponse
    {
        return response()->json([
            'data' => $vehicle->photos()->get(),
        ]);
    }

    public function store(Request $request, Vehicle $vehicle): JsonResponse
    {
        $request->validate([
            'photos' => ['required', 'array', 'min:1', 'max:'.VehiclePhotoStorage::MAX_PHOTOS_PER_VEHICLE],
            'photos.*' => [
                'file',
                // Not: Laravel'in `image` kuralı HEIC/HEIF MIME'ini tanımaz (iPhone fotoğrafları).
                // `mimetypes` ile finfo üzerinden gerçek MIME kontrolü yapıyoruz; ayrıca
                // `mimes` ile uzantı kara listesini uyguluyoruz.
                'mimetypes:image/jpeg,image/png,image/webp,image/heic,image/heif',
                'mimes:jpeg,jpg,png,webp,heic,heif',
                'max:'.(int) (VehiclePhotoStorage::MAX_SIZE_BYTES / 1024),
            ],
        ]);

        $current = (int) $vehicle->photos()->count();
        $incoming = count($request->file('photos', []));
        if ($current + $incoming > VehiclePhotoStorage::MAX_PHOTOS_PER_VEHICLE) {
            abort(422, 'Araç başına en fazla '.VehiclePhotoStorage::MAX_PHOTOS_PER_VEHICLE.' fotoğraf yüklenebilir.');
        }

        $created = [];
        foreach ($request->file('photos', []) as $file) {
            $photo = VehiclePhotoStorage::store($vehicle, $file);
            AuditLogger::log('vehicle.photo_uploaded', $photo, [
                'vehicle_id' => $vehicle->id,
                'size' => $photo->size,
                'mime' => $photo->mime,
            ]);
            $created[] = $photo->fresh();
        }

        return response()->json(['data' => $created], 201);
    }

    public function destroy(Vehicle $vehicle, VehiclePhoto $photo): JsonResponse
    {
        if ((int) $photo->vehicle_id !== (int) $vehicle->id) {
            abort(404);
        }

        AuditLogger::log('vehicle.photo_deleted', $photo, [
            'vehicle_id' => $vehicle->id,
        ]);
        VehiclePhotoStorage::delete($photo);

        return response()->json(null, 204);
    }
}
