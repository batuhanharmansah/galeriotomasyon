<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\UpcomingDuesBuilder;
use App\Support\FinancialVisibility;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Galerinin tüm yaklaşan işlerini (sigorta/kasko/muayene/MTV, çek-senet vadesi,
 * kredi taksiti) tek listede döner. Dashboard'daki 7 günlük önizlemenin aksine
 * burada tarih aralığı serbestçe seçilebilir ve sonuç sayısı sınırlı değildir.
 */
class UpcomingDuesController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $request->validate([
            'days' => ['nullable', 'integer', 'min:1', 'max:365'],
        ]);

        $days = (int) $request->integer('days', 30);
        $days = max(1, min(365, $days ?: 30));

        $today = Carbon::today();
        $items = UpcomingDuesBuilder::build($today, $days, 300);

        if (! FinancialVisibility::allowed($request)) {
            $items = UpcomingDuesBuilder::mask($items);
        }

        return response()->json([
            'range' => [
                'from' => $today->toDateString(),
                'to' => $today->copy()->addDays($days)->toDateString(),
            ],
            'days' => $days,
            'items' => $items,
        ]);
    }
}
