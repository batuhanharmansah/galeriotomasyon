<?php

namespace App\Support;

use Illuminate\Http\Request;

final class FinancialVisibility
{
    public static function allowed(?Request $request = null): bool
    {
        $request ??= request();
        $user = $request?->user();
        if (! $user) {
            return false;
        }
        if ($user->is_super_admin) {
            return true;
        }

        return $user->can('financials.view');
    }
}
