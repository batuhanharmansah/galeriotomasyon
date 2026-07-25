<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Vehicle;
use App\Services\AuditLogger;
use App\Services\DocumentStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VehicleDocumentController extends Controller
{
    public function index(Vehicle $vehicle): JsonResponse
    {
        return response()->json([
            'data' => $vehicle->documents()->orderByDesc('id')->get(),
        ]);
    }

    public function store(Request $request, Vehicle $vehicle): JsonResponse
    {
        $request->validate([
            'documents' => ['required', 'array', 'min:1', 'max:'.DocumentStorage::MAX_DOCUMENTS_PER_OWNER],
            'documents.*' => [
                'file',
                'mimetypes:'.implode(',', DocumentStorage::ALLOWED_MIMES),
                'mimes:pdf,jpeg,jpg,png,heic,heif',
                'max:'.(int) (DocumentStorage::MAX_SIZE_BYTES / 1024),
            ],
        ]);

        $current = (int) $vehicle->documents()->count();
        $incoming = count($request->file('documents', []));
        if ($current + $incoming > DocumentStorage::MAX_DOCUMENTS_PER_OWNER) {
            abort(422, 'Araç başına en fazla '.DocumentStorage::MAX_DOCUMENTS_PER_OWNER.' belge yüklenebilir.');
        }

        $created = [];
        foreach ($request->file('documents', []) as $file) {
            $document = DocumentStorage::store($vehicle, $file, (int) $vehicle->tenant_id);
            AuditLogger::log('vehicle.document_uploaded', $document, [
                'vehicle_id' => $vehicle->id,
                'size' => $document->size_bytes,
                'mime' => $document->mime,
            ]);
            $created[] = $document->fresh();
        }

        return response()->json(['data' => $created], 201);
    }

    public function destroy(Vehicle $vehicle, Document $document): JsonResponse
    {
        if ($document->documentable_type !== Vehicle::class || (int) $document->documentable_id !== (int) $vehicle->id) {
            abort(404);
        }

        AuditLogger::log('vehicle.document_deleted', $document, [
            'vehicle_id' => $vehicle->id,
        ]);
        DocumentStorage::delete($document);

        return response()->json(null, 204);
    }
}
