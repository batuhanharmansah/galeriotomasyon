<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\NegotiableInstrument;
use App\Services\AuditLogger;
use App\Services\DocumentStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InstrumentDocumentController extends Controller
{
    public function index(NegotiableInstrument $negotiableInstrument): JsonResponse
    {
        return response()->json([
            'data' => $negotiableInstrument->documents()->orderByDesc('id')->get(),
        ]);
    }

    public function store(Request $request, NegotiableInstrument $negotiableInstrument): JsonResponse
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

        $created = [];
        foreach ($request->file('documents', []) as $file) {
            $document = DocumentStorage::store($negotiableInstrument, $file, (int) $negotiableInstrument->tenant_id);
            AuditLogger::log('instrument.document_uploaded', $document, [
                'negotiable_instrument_id' => $negotiableInstrument->id,
            ]);
            $created[] = $document->fresh();
        }

        return response()->json(['data' => $created], 201);
    }

    public function destroy(NegotiableInstrument $negotiableInstrument, Document $document): JsonResponse
    {
        if ($document->documentable_type !== NegotiableInstrument::class || (int) $document->documentable_id !== (int) $negotiableInstrument->id) {
            abort(404);
        }

        AuditLogger::log('instrument.document_deleted', $document, [
            'negotiable_instrument_id' => $negotiableInstrument->id,
        ]);
        DocumentStorage::delete($document);

        return response()->json(null, 204);
    }
}
