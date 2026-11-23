<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use App\Models\ContactMovement;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ContactController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Contact::query()->orderByDesc('id');

        if ($type = $request->query('type')) {
            $query->where('type', $type);
        }
        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $query->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('name'), [$like])
                    ->orWhereRaw(Pagination::likeSql('phone'), [$like])
                    ->orWhereRaw(Pagination::likeSql('email'), [$like])
                    ->orWhereRaw(Pagination::likeSql('tax_id'), [$like]);
            });
        }

        $canFin = FinancialVisibility::allowed($request);

        return response()->json($query->paginate(Pagination::perPage($request))->through(function (Contact $c) use ($canFin) {
            if ($canFin) {
                return $c;
            }

            return array_merge($c->toArray(), ['balance' => null]);
        }));
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'type' => ['required', 'in:customer,supplier,both'],
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:64'],
            'email' => ['nullable', 'email', 'max:255'],
            'tax_id' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string'],
            'risk_limit_amount' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'risk_limit_action' => $canFin ? ['nullable', 'in:warn,block'] : ['prohibited'],
        ]);

        $contact = Contact::query()->create($data);
        AuditLogger::log('contact.created', $contact);

        return response()->json($contact, 201);
    }

    public function show(Request $request, Contact $contact): JsonResponse
    {
        $contact->load('movements');
        if (! FinancialVisibility::allowed($request)) {
            $contact->setAttribute('balance', null);
            $contact->movements->each(function (ContactMovement $m): void {
                $m->setAttribute('amount', null);
            });
        }

        return response()->json($contact);
    }

    public function update(Request $request, Contact $contact): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'type' => ['sometimes', 'in:customer,supplier,both'],
            'name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:64'],
            'email' => ['nullable', 'email', 'max:255'],
            'tax_id' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string'],
            'risk_limit_amount' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'risk_limit_action' => $canFin ? ['nullable', 'in:warn,block'] : ['prohibited'],
        ]);

        $contact->update($data);
        AuditLogger::log('contact.updated', $contact, $data);

        return response()->json($contact->fresh());
    }

    public function destroy(Contact $contact): JsonResponse
    {
        AuditLogger::log('contact.deleted', $contact);
        $contact->delete();

        return response()->json(null, 204);
    }

    public function storeMovement(Request $request, Contact $contact): JsonResponse
    {
        $data = $request->validate([
            'occurred_at' => ['required', 'date'],
            'entry_type' => ['required', 'string', 'max:64'],
            'description' => ['nullable', 'string'],
            'amount' => ['required', 'numeric'],
        ]);

        $prospectiveBalance = (float) $contact->balance + (float) $data['amount'];
        // Yalnızca bakiyeyi ARTIRAN hareketler limite takılır; tahsilat/ödeme (negatif tutar)
        // limit aşılmış olsa bile her zaman girilebilmelidir.
        if ((float) $data['amount'] > 0 && $contact->wouldExceedBlockedRiskLimit($prospectiveBalance)) {
            abort(422, 'Bu işlem carinin tanımlı risk limitini aşıyor. İşlem engellendi.');
        }

        $movement = DB::transaction(function () use ($contact, $data): ContactMovement {
            $movement = $contact->movements()->create([
                ...$data,
                'tenant_id' => $contact->tenant_id,
            ]);
            $contact->increment('balance', $data['amount']);

            return $movement;
        });

        AuditLogger::log('contact.movement_created', $movement);

        return response()->json($movement, 201);
    }
}
