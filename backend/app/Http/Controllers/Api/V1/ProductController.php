<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $q = Product::query()->orderBy('name')->orderBy('id');
        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $q->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('name'), [$like])
                    ->orWhereRaw(Pagination::likeSql('sku'), [$like])
                    ->orWhereRaw(Pagination::likeSql('barcode'), [$like]);
            });
        }

        return response()->json($q->paginate(Pagination::perPage($request))->through(function (Product $p) use ($canFin) {
            if ($canFin) {
                return $p;
            }

            return array_merge($p->toArray(), ['purchase_price' => null, 'sale_price' => null]);
        }));
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:64'],
            'barcode' => ['nullable', 'string', 'max:64'],
            'unit' => ['nullable', 'string', 'max:32'],
            'purchase_price' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'sale_price' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'stock_quantity' => ['nullable', 'numeric', 'min:0'],
            'category' => ['nullable', 'string', 'max:128'],
            'brand' => ['nullable', 'string', 'max:128'],
            'description' => ['nullable', 'string'],
        ]);

        $product = Product::query()->create($data);
        AuditLogger::log('product.created', $product);

        return response()->json($product, 201);
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:64'],
            'barcode' => ['nullable', 'string', 'max:64'],
            'unit' => ['nullable', 'string', 'max:32'],
            'purchase_price' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'sale_price' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'stock_quantity' => ['nullable', 'numeric', 'min:0'],
            'category' => ['nullable', 'string', 'max:128'],
            'brand' => ['nullable', 'string', 'max:128'],
            'description' => ['nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product->update($data);
        AuditLogger::log('product.updated', $product, $data);

        return response()->json($product->fresh());
    }

    public function destroy(Product $product): JsonResponse
    {
        AuditLogger::log('product.deleted', $product);
        $product->delete();

        return response()->json(null, 204);
    }

    /** Stok girişi/çıkışı — miktarı artırır/azaltır. */
    public function adjustStock(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'direction' => ['required', 'in:in,out'],
            'quantity' => ['required', 'numeric', 'min:0.01'],
        ]);

        $delta = $data['direction'] === 'in' ? (float) $data['quantity'] : -1 * (float) $data['quantity'];
        $product->increment('stock_quantity', $delta);
        AuditLogger::log('product.stock_adjusted', $product, $data);

        return response()->json($product->fresh());
    }
}
