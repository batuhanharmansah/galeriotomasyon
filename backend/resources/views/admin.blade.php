<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Platform yönetimi — GaleriERP</title>
    @vite(['resources/css/admin.css', 'resources/js/admin.js'])
</head>
<body>

<div id="view-login" class="admin-login">
    <div class="admin-login-card">
        <div class="admin-brand">Galeri<span>ERP</span> <small>Platform</small></div>
        <p class="admin-lead">Sadece süper yönetici hesapları giriş yapabilir.</p>
        <div id="msg-admin" class="admin-msg hidden" role="alert"></div>
        <label for="adm-email">E-posta</label>
        <input type="email" id="adm-email" autocomplete="username" placeholder="admin@firma.com">
        <label for="adm-pass">Şifre</label>
        <input type="password" id="adm-pass" autocomplete="current-password" placeholder="••••••••">
        <button type="button" class="btn-admin-primary" id="adm-login-btn">Giriş</button>
        <p class="admin-foot"><a href="/">← Kiracı paneline dön</a></p>
    </div>
</div>

<div id="view-app" class="admin-app hidden">
    <aside class="admin-sidebar" aria-label="Platform menüsü">
        <div class="admin-brand admin-brand--side">Galeri<span>ERP</span></div>
        <nav class="admin-nav">
            <button type="button" class="admin-nav-item active" data-adm-action="go-tab" data-tab="summary">Özet</button>
            <button type="button" class="admin-nav-item" data-adm-action="go-tab" data-tab="tenants">Galeriler</button>
            <button type="button" class="admin-nav-item" data-adm-action="go-tab" data-tab="settings">Ayarlar</button>
        </nav>
        <div class="admin-sidebar-foot">
            <span id="adm-user-name" class="admin-user">—</span>
            <button type="button" class="btn-admin-ghost btn-admin-block" data-adm-action="logout">Çıkış</button>
        </div>
    </aside>
    <div class="admin-main">
        <header class="admin-topbar">
            <h1 id="adm-page-title">Özet</h1>
            <p id="adm-page-sub" class="admin-sub">Kiracılar ve kayıt ücretleri</p>
        </header>
        <main class="admin-content">
            <div id="tab-summary" class="admin-tab active">
                <div class="admin-stats" id="adm-stats"></div>
            </div>
            <div id="tab-tenants" class="admin-tab">
                <div class="admin-toolbar">
                    <button type="button" class="btn-admin-primary" style="width:auto" data-adm-action="provision-open">Yeni galeri</button>
                    <label class="admin-check"><input type="checkbox" id="adm-filter-unpaid"> Sadece kayıt ücreti ödenmemiş</label>
                    <button type="button" class="btn-admin-ghost" data-adm-action="tenants-reload">Yenile</button>
                </div>
                <div class="admin-table-wrap">
                    <table class="admin-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Galeri</th>
                                <th>Sahip</th>
                                <th>Durum</th>
                                <th>Kayıt ücreti</th>
                                <th>Abonelik</th>
                                <th>İşlem</th>
                            </tr>
                        </thead>
                        <tbody id="adm-tb-tenants"></tbody>
                    </table>
                </div>
                <div class="admin-pagination" id="adm-tenants-pag"></div>
            </div>
            <div id="tab-settings" class="admin-tab">
                <div class="admin-card">
                    <h2>Ücret ve plan referansları</h2>
                    <p class="admin-muted">Her <strong>galeri (tenant)</strong> için kayıt ücreti ve abonelik ayrı tutulur; aynı kişiye ikinci galeri eklerken kayıtlı e-postayı kullanıp şifre alanlarını boş bırakın. Varsayılan tutarlar: <code>REGISTRATION_FEE_DEFAULT_AMOUNT</code> (kayıt ücreti referansı) ve <code>STANDARD_PLAN_PRICE_MONTHLY</code> (standart plan aylık referansı, yeni oluşturulan plan kaydında).</p>
                    <p class="admin-muted">Askıya alınan kiracılar girişte <code>X-Tenant-Id</code> ile API çağrısı yaptığında <strong>403</strong> alır.</p>
                </div>
            </div>
        </main>
    </div>
</div>

<div id="adm-modal-root" class="adm-modal-root hidden" aria-hidden="true">
    <div class="adm-modal-backdrop" id="adm-modal-backdrop" data-adm-action="modal-close" role="presentation"></div>
    <div class="adm-modal" role="dialog" aria-modal="true" aria-labelledby="adm-modal-title" tabindex="-1">
        <h2 id="adm-modal-title">Kayıt ücreti</h2>
        <div id="adm-modal-body"></div>
        <div class="adm-modal-foot" id="adm-modal-foot"></div>
    </div>
</div>

</body>
</html>
