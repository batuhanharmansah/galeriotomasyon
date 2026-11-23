<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Partner;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PartnerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = Partner::query()->orderBy('sort_order')->orderBy('name')->orderBy('id');
        if ($search = Pagination::searchTerm($request)) {
            $q->whereRaw(Pagination::likeSql('name'), [Pagination::likePattern($search)]);
        }

        $canFin = FinancialVisibility::allowed($request);

        return response()->json($q->paginate(Pagination::perPage($request))->through(function (Partner $p) use ($canFin) {
            if ($canFin) {
                return $p;
            }
            $row = $p->toArray();
            $row['share_percent'] = null;

            return $row;
        }));
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:64'],
            'share_percent' => $canFin ? ['nullable', 'numeric', 'min:0', 'max:100'] : ['prohibited'],
            'notes' => ['nullable', 'string'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:65535'],
        ]);

        $partner = Partner::query()->create($data);
        AuditLogger::log('partner.created', $partner);

        return response()->json($partner, 201);
    }

    public function show(Request $request, Partner $partner): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        if ($canFin) {
            return response()->json($partner);
        }
        $row = $partner->toArray();
        $row['share_percent'] = null;

        return response()->json($row);
    }

    public function update(Request $request, Partner $partner): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:64'],
            'share_percent' => $canFin ? ['nullable', 'numeric', 'min:0', 'max:100'] : ['prohibited'],
            'notes' => ['nullable', 'string'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:65535'],
        ]);

        $partner->update($data);
        AuditLogger::log('partner.updated', $partner, $data);

        return response()->json($partner->fresh());
    }

    public function destroy(Partner $partner): JsonResponse
    {
        AuditLogger::log('partner.deleted', $partner);
        $partner->delete();

        return response()->json(null, 204);
    }
}
