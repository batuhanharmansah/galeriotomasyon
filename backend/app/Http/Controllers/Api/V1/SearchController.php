<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use App\Models\Employee;
use App\Models\Partner;
use App\Models\Vehicle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Galeri genelinde (araç/cari/personel/ortak) tek kutudan hızlı arama. */
class SearchController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $request->validate(['q' => ['required', 'string', 'min:2', 'max:100']]);
        $term = '%'.$request->string('q').'%';
        $user = $request->user();
        $results = [];

        if ($user && ($user->is_super_admin || $user->can('vehicles.view'))) {
            $results['vehicles'] = Vehicle::query()
                ->where(fn ($q) => $q->where('plate', 'like', $term)->orWhere('vin', 'like', $term))
                ->limit(10)
                ->get(['id', 'plate', 'vin', 'status'])
                ->map(fn (Vehicle $v) => ['id' => $v->id, 'title' => $v->plate, 'subtitle' => $v->vin])
                ->values();
        }

        if ($user && ($user->is_super_admin || $user->can('contacts.view'))) {
            $results['contacts'] = Contact::query()
                ->where('name', 'like', $term)
                ->limit(10)
                ->get(['id', 'name', 'phone'])
                ->map(fn (Contact $c) => ['id' => $c->id, 'title' => $c->name, 'subtitle' => $c->phone])
                ->values();
        }

        if ($user && ($user->is_super_admin || $user->can('employees.view'))) {
            $results['employees'] = Employee::query()
                ->where('name', 'like', $term)
                ->limit(10)
                ->get(['id', 'name', 'title'])
                ->map(fn (Employee $e) => ['id' => $e->id, 'title' => $e->name, 'subtitle' => $e->title])
                ->values();
        }

        if ($user && ($user->is_super_admin || $user->can('partners.view'))) {
            $results['partners'] = Partner::query()
                ->where('name', 'like', $term)
                ->limit(10)
                ->get(['id', 'name'])
                ->map(fn (Partner $p) => ['id' => $p->id, 'title' => $p->name, 'subtitle' => null])
                ->values();
        }

        return response()->json(['data' => $results]);
    }
}
