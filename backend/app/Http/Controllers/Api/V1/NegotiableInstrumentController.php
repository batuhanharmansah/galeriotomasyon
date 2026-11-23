<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\NegotiableInstrument;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NegotiableInstrumentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = NegotiableInstrument::query()->orderBy('due_date')->orderBy('id');
        if ($request->filled('status')) {
            $q->where('status', $request->string('status'));
        }
        if ($request->filled('direction')) {
            $q->where('direction', $request->string('direction'));
        }

        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $q->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('party_name'), [$like])
                    ->orWhereRaw(Pagination::likeSql('serial_number'), [$like])
                    ->orWhereRaw(Pagination::likeSql('bank_name'), [$like]);
            });
        }

        $canFin = FinancialVisibility::allowed($request);

        return response()->json($q->paginate(Pagination::perPage($request))->through(function (NegotiableInstrument $row) use ($canFin) {
            if ($canFin) {
                return $row;
            }

            return array_merge($row->toArray(), ['amount' => null]);
        }));
    }

    public function show(Request $request, NegotiableInstrument $negotiableInstrument): JsonResponse
    {
        if (! FinancialVisibility::allowed($request)) {
            $negotiableInstrument->setAttribute('amount', null);
        }

        return response()->json($negotiableInstrument);
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'direction' => ['required', 'in:received,given'],
            'instrument_type' => ['required', 'in:check,promissory_note'],
            'party_name' => ['required', 'string', 'max:255'],
            'amount' => $canFin ? ['required', 'numeric', 'min:0.01'] : ['prohibited'],
            'due_date' => ['required', 'date'],
            'status' => ['sometimes', 'in:pending,paid,bounced,cancelled'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'serial_number' => ['nullable', 'string', 'max:128'],
            'notes' => ['nullable', 'string'],
        ]);

        $row = NegotiableInstrument::query()->create($data);
        AuditLogger::log('instrument.created', $row);

        if (! $canFin) {
            $row->setAttribute('amount', null);
        }

        return response()->json($row, 201);
    }

    public function update(Request $request, NegotiableInstrument $negotiableInstrument): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'direction' => ['sometimes', 'in:received,given'],
            'instrument_type' => ['sometimes', 'in:check,promissory_note'],
            'party_name' => ['sometimes', 'string', 'max:255'],
            'amount' => $canFin ? ['sometimes', 'numeric', 'min:0.01'] : ['prohibited'],
            'due_date' => ['sometimes', 'date'],
            'status' => ['sometimes', 'in:pending,paid,bounced,cancelled'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'serial_number' => ['nullable', 'string', 'max:128'],
            'notes' => ['nullable', 'string'],
        ]);

        $negotiableInstrument->update($data);
        AuditLogger::log('instrument.updated', $negotiableInstrument, $data);

        $fresh = $negotiableInstrument->fresh();
        if (! FinancialVisibility::allowed($request)) {
            $fresh->setAttribute('amount', null);
        }

        return response()->json($fresh);
    }

    public function destroy(NegotiableInstrument $negotiableInstrument): JsonResponse
    {
        AuditLogger::log('instrument.deleted', $negotiableInstrument);
        $negotiableInstrument->delete();

        return response()->json(null, 204);
    }
}
