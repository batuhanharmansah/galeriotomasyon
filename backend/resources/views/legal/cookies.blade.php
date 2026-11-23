@extends('legal.layout')

@section('title', 'Çerez Bildirimi')
@section('heading', 'Çerez ve Yerel Depolama Bildirimi')

@section('content')
    <p>
        Web paneli yalnızca hizmetin çalışması için gerekli teknolojileri kullanır. Reklam veya üçüncü taraf izleme
        çerezi kullanılmaz. <span class="placeholder">[Analitik/pazarlama aracı eklenirse bu metin ve onay mekanizması güncellenmelidir.]</span>
    </p>

    <table>
        <tr><th>Ad</th><th>Tür</th><th>Amaç</th><th>Süre</th></tr>
        <tr><td>Oturum (localStorage: erişim jetonu)</td><td>Zorunlu</td><td>Giriş durumunu korur</td><td>Çıkış yapılana kadar</td></tr>
        <tr><td>Seçili galeri (localStorage)</td><td>Zorunlu</td><td>Çoklu galeri seçiminizi hatırlar</td><td>Çıkış yapılana kadar</td></tr>
        <tr><td>Laravel oturum çerezi</td><td>Zorunlu</td><td>Sunucu oturumu / CSRF koruması</td><td>Oturum</td></tr>
    </table>

    <p>
        Tarayıcı ayarlarından çerezleri silebilirsiniz; bu durumda yeniden giriş yapmanız gerekir. Mobil uygulama
        çerez kullanmaz; oturum jetonu cihazda uygulama deposunda tutulur ve çıkışta silinir.
    </p>
@endsection
