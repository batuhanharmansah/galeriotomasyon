<?php

use App\Http\Controllers\PublicVehicleShareController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('panel');
});

Route::get('/admin', function () {
    return view('admin');
});

// Hukuki metinler (taslak) — herkese açık, oturum gerektirmez. Mobil uygulama ve web giriş sayfası bağlantı verir.
Route::middleware('throttle:public-share')->group(function (): void {
    Route::view('/gizlilik', 'legal.privacy')->name('legal.privacy');
    Route::view('/kvkk', 'legal.kvkk')->name('legal.kvkk');
    Route::view('/kullanim-kosullari', 'legal.terms')->name('legal.terms');
    Route::view('/cerez', 'legal.cookies')->name('legal.cookies');
});

Route::get('/s/{token}', [PublicVehicleShareController::class, 'showHtml'])
    ->where('token', '[A-Za-z0-9]{16,64}')
    ->middleware('throttle:public-share')
    ->name('public.vehicle.share');
