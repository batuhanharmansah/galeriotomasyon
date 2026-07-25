<?php

use App\Http\Controllers\PublicVehicleShareController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('panel');
});

Route::get('/admin', function () {
    return view('admin');
});

Route::get('/s/{token}', [PublicVehicleShareController::class, 'showHtml'])
    ->where('token', '[A-Za-z0-9]{16,64}')
    ->middleware('throttle:public-share')
    ->name('public.vehicle.share');
