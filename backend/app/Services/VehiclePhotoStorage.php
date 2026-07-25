<?php

namespace App\Services;

use App\Models\Vehicle;
use App\Models\VehiclePhoto;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class VehiclePhotoStorage
{
    public const DISK = 'public';

    public const MAX_SIZE_BYTES = 8 * 1024 * 1024;

    public const MAX_PHOTOS_PER_VEHICLE = 20;

    /** @var list<string> */
    public const ALLOWED_MIMES = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/heic',
        'image/heif',
    ];

    public static function diskInstance(): Filesystem
    {
        return Storage::disk(self::DISK);
    }

    public static function store(Vehicle $vehicle, UploadedFile $file): VehiclePhoto
    {
        $mime = $file->getMimeType() ?: 'application/octet-stream';
        $size = (int) $file->getSize();

        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            abort(422, 'Desteklenmeyen dosya türü.');
        }
        if ($size <= 0 || $size > self::MAX_SIZE_BYTES) {
            abort(422, 'Dosya boyutu sınırı aşıldı (maks. 8 MB).');
        }

        $extension = self::safeExtension($file);
        $directory = sprintf('vehicles/%d/%d', (int) $vehicle->tenant_id, (int) $vehicle->id);
        $filename = Str::uuid()->toString().($extension ? '.'.$extension : '');

        $path = $file->storeAs($directory, $filename, self::DISK);
        if (! $path) {
            abort(500, 'Dosya kaydedilemedi.');
        }

        return VehiclePhoto::query()->create([
            'tenant_id' => $vehicle->tenant_id,
            'vehicle_id' => $vehicle->id,
            'disk' => self::DISK,
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime' => $mime,
            'size' => $size,
            'sort_order' => (int) $vehicle->photos()->max('sort_order') + 1,
        ]);
    }

    public static function delete(VehiclePhoto $photo): void
    {
        $disk = Storage::disk($photo->disk ?: self::DISK);
        if ($photo->path && $disk->exists($photo->path)) {
            $disk->delete($photo->path);
        }
        $photo->delete();
    }

    private static function safeExtension(UploadedFile $file): ?string
    {
        $ext = strtolower((string) $file->getClientOriginalExtension());
        $whitelist = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
        if (in_array($ext, $whitelist, true)) {
            return $ext;
        }

        return match ($file->getMimeType()) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/heic' => 'heic',
            'image/heif' => 'heif',
            default => null,
        };
    }
}
