<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Services\DocumentStorage;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * İmzalı bağlantıyla belge akıtır. Yetki, bağlantıyı üreten (oturumlu + yetkili) liste
 * isteğinde denetlenir; imza ve süre `signed` middleware ile doğrulanır.
 */
class DocumentFileController extends Controller
{
    public function __invoke(int $document): StreamedResponse
    {
        // İmzalı rota kiracı bağlamı olmadan çalışır; kimlik imza ile doğrulandığı için kapsam dışı sorgu güvenli.
        $doc = Document::query()->withoutGlobalScopes()->findOrFail($document);

        $disk = collect([DocumentStorage::DISK, DocumentStorage::LEGACY_DISK])
            ->first(fn (string $name) => $doc->path && Storage::disk($name)->exists($doc->path));
        abort_if($disk === null, 404);

        $name = str_replace(['"', "\r", "\n", '\\'], '', (string) ($doc->original_name ?: 'belge'));

        return Storage::disk($disk)->response($doc->path, $name, [
            'Content-Type' => $doc->mime ?: 'application/octet-stream',
            'Content-Disposition' => 'inline; filename="'.$name.'"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=300',
        ]);
    }
}
