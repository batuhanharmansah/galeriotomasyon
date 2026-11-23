<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\TenantScoped;
use App\Models\Quote;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class QuoteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $q = Quote::query()->with('contact:id,name')->orderByDesc('id');

        if ($request->filled('status')) {
            $q->where('status', (string) $request->query('status'));
        }
        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $q->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('title'), [$like])
                    ->orWhereHas('contact', fn ($c) => $c->whereRaw(Pagination::likeSql('name'), [$like]));
            });
        }

        return response()->json($q->paginate(Pagination::perPage($request))->through(function (Quote $quote) use ($canFin) {
            if ($canFin) {
                return $quote;
            }

            return array_merge($quote->toArray(), ['total' => null]);
        }));
    }

    public function show(Request $request, Quote $quote): JsonResponse
    {
        $quote->load(['contact:id,name', 'items']);
        if (! FinancialVisibility::allowed($request)) {
            $quote->setAttribute('total', null);
            $quote->items->each(fn ($i) => $i->setAttribute('unit_price', null));
        }

        return response()->json($quote);
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'contact_id' => ['nullable', 'integer', TenantScoped::exists('contacts')],
            'currency' => ['nullable', 'string', 'max:8'],
            'status' => ['nullable', Rule::in(Quote::STATUSES)],
            'notes' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.description' => ['required', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'numeric', 'min:0.01'],
            'items.*.unit' => ['nullable', 'string', 'max:32'],
            'items.*.unit_price' => $canFin ? ['required', 'numeric', 'min:0'] : ['prohibited'],
        ]);

        $quote = DB::transaction(function () use ($data): Quote {
            $quote = Quote::query()->create([
                'title' => $data['title'],
                'contact_id' => $data['contact_id'] ?? null,
                'currency' => $data['currency'] ?? 'TRY',
                'status' => $data['status'] ?? 'draft',
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $idx => $item) {
                $quote->items()->create([
                    'description' => $item['description'],
                    'quantity' => $item['quantity'],
                    'unit' => $item['unit'] ?? 'adet',
                    'unit_price' => $item['unit_price'] ?? 0,
                    'sort_order' => $idx,
                ]);
            }

            $quote->recomputeTotal();

            return $quote;
        });

        AuditLogger::log('quote.created', $quote);

        return response()->json($quote->load('items'), 201);
    }

    public function update(Request $request, Quote $quote): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'contact_id' => ['nullable', 'integer', TenantScoped::exists('contacts')],
            'status' => ['sometimes', Rule::in(Quote::STATUSES)],
            'notes' => ['nullable', 'string'],
            'items' => ['sometimes', 'array', 'min:1'],
            'items.*.description' => ['required_with:items', 'string', 'max:255'],
            'items.*.quantity' => ['required_with:items', 'numeric', 'min:0.01'],
            'items.*.unit' => ['nullable', 'string', 'max:32'],
            'items.*.unit_price' => $canFin ? ['required_with:items', 'numeric', 'min:0'] : ['prohibited'],
        ]);

        DB::transaction(function () use ($quote, $data): void {
            $quote->update(collect($data)->except('items')->all());

            if (isset($data['items'])) {
                $quote->items()->delete();
                foreach ($data['items'] as $idx => $item) {
                    $quote->items()->create([
                        'description' => $item['description'],
                        'quantity' => $item['quantity'],
                        'unit' => $item['unit'] ?? 'adet',
                        'unit_price' => $item['unit_price'] ?? 0,
                        'sort_order' => $idx,
                    ]);
                }
                $quote->recomputeTotal();
            }
        });

        AuditLogger::log('quote.updated', $quote, $data);

        return response()->json($quote->fresh()->load('items'));
    }

    public function destroy(Quote $quote): JsonResponse
    {
        AuditLogger::log('quote.deleted', $quote);
        $quote->delete();

        return response()->json(null, 204);
    }
}
