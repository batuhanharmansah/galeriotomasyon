<?php

namespace App\Services;

use App\Models\Document;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DocumentStorage
{
    /** Özel disk: dosyalara yalnızca imzalı/yetkili uç noktalardan erişilir (doğrudan /storage URL'si yok). */
    public const DISK = 'local';

    /** Eski (herkese açık) diskte kalmış belgeler için okuma/silme geri dönüşü. */
    public const LEGACY_DISK = 'public';

    public const MAX_SIZE_BYTES = 15 * 1024 * 1024;

    public const MAX_DOCUMENTS_PER_OWNER = 30;

    /** @var list<string> */
    public const ALLOWED_MIMES = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/heic',
        'image/heif',
    ];

    public static function diskInstance(): Filesystem
    {
        return Storage::disk(self::DISK);
    }

    public static function store(Model $owner, UploadedFile $file, int $tenantId): Document
    {
        $mime = $file->getMimeType() ?: 'application/octet-stream';
        $size = (int) $file->getSize();

        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            abort(422, 'Desteklenmeyen dosya türü. Sadece PDF, JPEG, PNG veya HEIC yükleyebilirsiniz.');
        }
        if ($size <= 0 || $size > self::MAX_SIZE_BYTES) {
            abort(422, 'Dosya boyutu sınırı aşıldı (maks. 15 MB).');
        }

        $extension = self::safeExtension($file, $mime);
        $directory = sprintf('documents/%d/%s/%d', $tenantId, Str::snake(class_basename($owner)), (int) $owner->getKey());
        $filename = Str::uuid()->toString().($extension ? '.'.$extension : '');

        $path = $file->storeAs($directory, $filename, self::DISK);
        if (! $path) {
            abort(500, 'Dosya kaydedilemedi.');
        }

        return Document::query()->create([
            'tenant_id' => $tenantId,
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime' => $mime,
            'size_bytes' => $size,
            'documentable_type' => $owner::class,
            'documentable_id' => $owner->getKey(),
        ]);
    }

    public static function delete(Document $document): void
    {
        if ($document->path) {
            foreach ([self::DISK, self::LEGACY_DISK] as $name) {
                $disk = Storage::disk($name);
                if ($disk->exists($document->path)) {
                    $disk->delete($document->path);
                }
            }
        }
        $document->delete();
    }

    private static function safeExtension(UploadedFile $file, string $mime): ?string
    {
        $ext = strtolower((string) $file->getClientOriginalExtension());
        $whitelist = ['pdf', 'jpg', 'jpeg', 'png', 'heic', 'heif'];
        if (in_array($ext, $whitelist, true)) {
            return $ext;
        }

        return match ($mime) {
            'application/pdf' => 'pdf',
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/heic' => 'heic',
            'image/heif' => 'heif',
            default => null,
        };
    }
}
