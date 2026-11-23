<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\FixedAsset;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FixedAssetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $q = FixedAsset::query()->orderByDesc('purchase_date')->orderByDesc('id');
        if ($search = Pagination::searchTerm($request)) {
            $q->whereRaw(Pagination::likeSql('name'), [Pagination::likePattern($search)]);
        }

        return response()->json($q->paginate(Pagination::perPage($request))->through(function (FixedAsset $a) use ($canFin) {
            if ($canFin) {
                return $a;
            }

            return array_merge($a->toArray(), ['purchase_price' => null, 'current_value' => null]);
        }));
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:128'],
            'description' => ['nullable', 'string'],
            'purchase_price' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'purchase_date' => ['nullable', 'date'],
            'current_value' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'useful_life_years' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $asset = FixedAsset::query()->create($data);
        AuditLogger::log('fixed_asset.created', $asset);

        return response()->json($asset, 201);
    }

    public function update(Request $request, FixedAsset $fixedAsset): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:128'],
            'description' => ['nullable', 'string'],
            'purchase_price' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'purchase_date' => ['nullable', 'date'],
            'current_value' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'useful_life_years' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $fixedAsset->update($data);
        AuditLogger::log('fixed_asset.updated', $fixedAsset, $data);

        return response()->json($fixedAsset->fresh());
    }

    public function destroy(FixedAsset $fixedAsset): JsonResponse
    {
        AuditLogger::log('fixed_asset.deleted', $fixedAsset);
        $fixedAsset->delete();

        return response()->json(null, 204);
    }
}
