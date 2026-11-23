const LS_ADMIN_TOKEN = 'galeri_admin_token';

const TAB_META = {
    summary: { title: 'Özet', sub: 'Kiracılar ve kayıt ücretleri' },
    tenants: { title: 'Galeriler', sub: 'Kayıt ücreti ve askıya alma' },
    settings: { title: 'Ayarlar', sub: 'Politika ve ortam notları' },
};

let admTenantsPage = 1;
let admStatsCache = null;

function admMsg(text, isErr) {
    const el = document.getElementById('msg-admin');
    if (!el) return;
    if (!text) {
        el.classList.add('hidden');
        return;
    }
    el.textContent = text;
    el.className = 'admin-msg ' + (isErr ? 'err' : 'ok');
    el.classList.remove('hidden');
}

function fmtMoney(n) {
    if (typeof n !== 'number' || Number.isNaN(n)) return '—';
    return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
}

function esc(s) {
    if (s == null || s === '') return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function d10(v) {
    if (!v) return '—';
    return String(v).slice(0, 10);
}

async function adminApi(path, opts = {}) {
    const headers = Object.assign({ Accept: 'application/json' }, opts.headers || {});
    if (opts.body && typeof opts.body === 'string' && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }
    const token = localStorage.getItem(LS_ADMIN_TOKEN);
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch('/api' + path, Object.assign({}, opts, { headers }));
    const text = await res.text();
    let data = null;
    try {
        data = text ? JSON.parse(text) : null;
    } catch (_) {
        data = { message: text };
    }
    if (!res.ok) {
        let msg = typeof data?.message === 'string' ? data.message : 'Hata ' + res.status;
        if (data?.errors && typeof data.errors === 'object') {
            const first = Object.values(data.errors).find((v) => Array.isArray(v) && v.length);
            if (first?.[0]) msg = first[0];
        }
        throw new Error(msg);
    }
    return data;
}

async function adminLogin() {
    admMsg('');
    const email = document.getElementById('adm-email').value.trim();
    const password = document.getElementById('adm-pass').value;
    try {
        const data = await adminApi('/v1/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
        if (!data.user?.is_super_admin) {
            admMsg('Bu hesap platform yöneticisi değil.', true);
            return;
        }
        localStorage.setItem(LS_ADMIN_TOKEN, data.token);
        adminShowApp(data.user);
    } catch (e) {
        admMsg(e.message, true);
    }
}

function adminLogout() {
    localStorage.removeItem(LS_ADMIN_TOKEN);
    document.getElementById('view-app').classList.add('hidden');
    document.getElementById('view-login').classList.remove('hidden');
    admMsg('');
}

function adminShowApp(user) {
    document.getElementById('view-login').classList.add('hidden');
    document.getElementById('view-app').classList.remove('hidden');
    document.getElementById('adm-user-name').textContent = user.name + ' · ' + user.email;
    adminGoTab('summary');
}

function adminGoTab(tab) {
    document.querySelectorAll('.admin-nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.admin-tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + tab));
    const m = TAB_META[tab] || { title: tab, sub: '' };
    document.getElementById('adm-page-title').textContent = m.title;
    document.getElementById('adm-page-sub').textContent = m.sub;
    if (tab === 'summary') adminLoadStats();
    if (tab === 'tenants') adminLoadTenants(1);
}

async function adminLoadStats() {
    const box = document.getElementById('adm-stats');
    if (!box) return;
    try {
        const s = await adminApi('/v1/admin/stats');
        admStatsCache = s;
        const subLines = Object.entries(s.subscriptions_by_status || {})
            .map(([k, v]) => `${esc(k)}: ${v}`)
            .join(' · ');
        box.innerHTML = `
            <div class="admin-stat-card"><div class="val">${s.tenants_total}</div><div class="lbl">Toplam galeri</div></div>
            <div class="admin-stat-card"><div class="val">${s.tenants_suspended}</div><div class="lbl">Askıda</div></div>
            <div class="admin-stat-card"><div class="val">${s.registration_fee_unpaid}</div><div class="lbl">Kayıt ücreti bekleyen</div></div>
            <div class="admin-stat-card"><div class="val">${s.registration_fee_paid}</div><div class="lbl">Kayıt ücreti alınan</div></div>
            <div class="admin-stat-card" style="grid-column:1/-1"><div class="val" style="font-size:0.95rem;color:var(--adm-muted);font-weight:600">${esc(subLines || '—')}</div><div class="lbl">Abonelik durumları</div></div>
            <div class="admin-stat-card"><div class="val">${fmtMoney(s.config?.registration_fee_default_amount ?? 0)}</div><div class="lbl">Referans kayıt ücreti (galeri başına)</div></div>
            <div class="admin-stat-card"><div class="val">${fmtMoney(s.config?.standard_plan_price_monthly ?? 0)}</div><div class="lbl">Standart plan — aylık referans</div></div>
        `;
    } catch (e) {
        box.innerHTML = '<p class="admin-muted">' + esc(e.message) + '</p>';
    }
}

async function adminLoadTenants(page) {
    admTenantsPage = page;
    const tb = document.getElementById('adm-tb-tenants');
    const pag = document.getElementById('adm-tenants-pag');
    const unpaidOnly = document.getElementById('adm-filter-unpaid')?.checked;
    if (!tb) return;
    tb.innerHTML = '<tr><td colspan="7">Yükleniyor…</td></tr>';
    try {
        let url = '/v1/admin/tenants?page=' + encodeURIComponent(page);
        if (unpaidOnly) url += '&unpaid_registration_fee=1';
        const data = await adminApi(url);
        const rows = data.data || [];
        tb.innerHTML =
            rows.length === 0
                ? '<tr><td colspan="7" class="admin-muted">Kayıt yok</td></tr>'
                : rows
                    .map((t) => {
                        const suspended = t.suspended_at != null;
                        const paid = t.registration_fee_paid_at != null;
                        const sub = t.latest_subscription;
                        const subLbl = sub ? esc(sub.status) + (sub.plan ? ' · ' + esc(sub.plan.name) : '') : '—';
                        const owner = (t.owners && t.owners[0]) || null;
                        const ownerCell = owner
                            ? `<span class="admin-muted" style="font-size:0.78rem">${esc(owner.name || '—')}</span><br><span style="font-size:0.82rem">${esc(owner.email || '—')}</span>`
                            : '<span class="admin-muted">—</span>';
                        const statusBadge = suspended
                            ? '<span class="admin-badge admin-badge--danger">Askıda</span>'
                            : '<span class="admin-badge admin-badge--ok">Aktif</span>';
                        const feeBadge = paid
                            ? '<span class="admin-badge admin-badge--ok">Ödendi</span> ' + d10(t.registration_fee_paid_at)
                            : '<span class="admin-badge admin-badge--warn">Bekliyor</span>';
                        const feeAmt = t.registration_fee_amount != null ? fmtMoney(Number(t.registration_fee_amount)) : '—';
                        return `<tr>
                        <td>${t.id}</td>
                        <td><strong>${esc(t.name)}</strong><br><span class="admin-muted" style="font-size:0.8rem">${esc(t.slug)}</span></td>
                        <td>${ownerCell}</td>
                        <td>${statusBadge}</td>
                        <td>${feeBadge}<br><span class="admin-muted" style="font-size:0.78rem">${feeAmt}</span></td>
                        <td>${subLbl}</td>
                        <td class="admin-actions">
                            ${!paid ? `<button type="button" data-adm-action="fee-open" data-tenant-id="${t.id}">Ücreti işaretle</button>` : `<button type="button" data-adm-action="fee-unpaid" data-tenant-id="${t.id}">Ödemeyi kaldır</button>`}
                            ${!suspended ? `<button type="button" data-adm-action="suspend" data-tenant-id="${t.id}">Askıya al</button>` : `<button type="button" data-adm-action="resume" data-tenant-id="${t.id}">Aç</button>`}
                            <button type="button" data-adm-action="sub-open" data-tenant-id="${t.id}" data-sub-status="${sub ? esc(sub.status) : 'trialing'}">Abonelik</button>
                        </td>
                    </tr>`;
                    })
                    .join('');
        if (pag && data.last_page) {
            const prev = data.current_page > 1 ? data.current_page - 1 : null;
            const next = data.current_page < data.last_page ? data.current_page + 1 : null;
            pag.innerHTML =
                `Sayfa ${data.current_page} / ${data.last_page} · Toplam ${data.total}` +
                (prev ? ` <button type="button" class="btn-admin-ghost" data-adm-action="tenants-page" data-tenants-page="${prev}">Önceki</button>` : '') +
                (next ? ` <button type="button" class="btn-admin-ghost" data-adm-action="tenants-page" data-tenants-page="${next}">Sonraki</button>` : '');
        }
    } catch (e) {
        tb.innerHTML = '<tr><td colspan="7">' + esc(e.message) + '</td></tr>';
        if (pag) pag.innerHTML = '';
    }
}

function admOpenProvisionModal() {
    document.getElementById('adm-modal-title').textContent = 'Yeni galeri';
    document.getElementById('adm-modal-body').innerHTML = `
        <p class="admin-muted" style="margin-top:0"><strong>Yeni kullanıcı:</strong> tüm alanları doldurun; şifreyi güvenli kanaldan iletin.<br><strong>Mevcut kullanıcıya ikinci galeri:</strong> kayıtlı e-postayı girin, <em>şifre alanlarını boş bırakın</em> — aynı hesapla yeni galeriye geçebilir; kayıt ücreti ve abonelik <strong>galeri başına</strong> ayrı tutulur.</p>
        <label for="adm-prov-tenant">Galeri / şirket adı</label>
        <input type="text" id="adm-prov-tenant" autocomplete="organization" placeholder="Örnek Otomotiv">
        <label for="adm-prov-owner">Sahip adı soyadı</label>
        <input type="text" id="adm-prov-owner" autocomplete="name" placeholder="Ad Soyad (isteğe bağlı: mevcut kullanıcıda adı günceller)">
        <label for="adm-prov-email">E-posta (giriş)</label>
        <input type="email" id="adm-prov-email" autocomplete="email" placeholder="ornek@firma.com">
        <label for="adm-prov-pass">Şifre <span class="admin-muted" style="font-weight:400">(yalnızca yeni kullanıcı)</span></label>
        <input type="password" id="adm-prov-pass" autocomplete="new-password" placeholder="Boş bırakılabilir (mevcut e-posta)">
        <label for="adm-prov-pass2">Şifre tekrar</label>
        <input type="password" id="adm-prov-pass2" autocomplete="new-password" placeholder="Boş bırakılabilir (mevcut e-posta)">
    `;
    document.getElementById('adm-modal-foot').innerHTML = `
        <button type="button" class="btn-admin-ghost" data-adm-action="modal-close">İptal</button>
        <button type="button" class="btn-admin-primary" style="width:auto" data-adm-action="provision-submit">Oluştur</button>
    `;
    admShowModal();
}

async function admSubmitProvision() {
    const tenant_name = document.getElementById('adm-prov-tenant').value.trim();
    const name = document.getElementById('adm-prov-owner').value.trim();
    const email = document.getElementById('adm-prov-email').value.trim();
    const password = document.getElementById('adm-prov-pass').value;
    const password_confirmation = document.getElementById('adm-prov-pass2').value;
    const body = { tenant_name, name, email };
    if (password !== '' || password_confirmation !== '') {
        body.password = password;
        body.password_confirmation = password_confirmation;
    }
    try {
        const data = await adminApi('/v1/admin/tenants', {
            method: 'POST',
            body: JSON.stringify(body),
        });
        admCloseModal();
        admMsg(typeof data?.message === 'string' ? data.message : 'İşlem tamamlandı.', false);
        adminLoadTenants(1);
        adminLoadStats();
    } catch (e) {
        alert(e.message);
    }
}

async function admSuspend(id) {
    if (!confirm('Bu galeriyi askıya almak istiyor musunuz? Kullanıcılar API üzerinden erişemez.')) return;
    try {
        await adminApi('/v1/admin/tenants/' + id + '/suspend', { method: 'POST', body: '{}' });
        adminLoadTenants(admTenantsPage);
        adminLoadStats();
    } catch (e) {
        alert(e.message);
    }
}

async function admResume(id) {
    try {
        await adminApi('/v1/admin/tenants/' + id + '/resume', { method: 'POST', body: '{}' });
        adminLoadTenants(admTenantsPage);
        adminLoadStats();
    } catch (e) {
        alert(e.message);
    }
}

function admOpenFeeModal(tenantId) {
    const def = admStatsCache?.config?.registration_fee_default_amount;
    document.getElementById('adm-modal-title').textContent = 'Kayıt ücreti — Galeri #' + tenantId;
    document.getElementById('adm-modal-body').innerHTML = `
        <p class="admin-muted" style="margin-top:0">Ödeme alındı olarak işaretlenir ve isteğe bağlı tutar / not kaydedilir.</p>
        <label for="adm-fee-amt">Tutar (TRY)</label>
        <input type="number" step="0.01" id="adm-fee-amt" value="${def != null && def > 0 ? def : ''}" placeholder="0.00">
        <label for="adm-fee-note">Not (havale ref. vb.)</label>
        <textarea id="adm-fee-note" rows="3" placeholder="İsteğe bağlı"></textarea>
    `;
    document.getElementById('adm-modal-foot').innerHTML = `
        <button type="button" class="btn-admin-ghost" data-adm-action="modal-close">İptal</button>
        <button type="button" class="btn-admin-primary" style="width:auto" data-adm-action="fee-submit" data-tenant-id="${tenantId}">Kaydet</button>
    `;
    admShowModal();
}

async function admSubmitFee(tenantId) {
    const amt = document.getElementById('adm-fee-amt').value;
    const note = document.getElementById('adm-fee-note').value.trim();
    const body = {
        paid: true,
        amount: amt ? parseFloat(amt) : null,
        note: note || null,
    };
    try {
        await adminApi('/v1/admin/tenants/' + tenantId + '/registration-fee', {
            method: 'PATCH',
            body: JSON.stringify(body),
        });
        admCloseModal();
        adminLoadTenants(admTenantsPage);
        adminLoadStats();
    } catch (e) {
        alert(e.message);
    }
}

async function admMarkFeeUnpaid(id) {
    if (!confirm('Kayıt ücreti ödemesini kaldırmak istiyor musunuz?')) return;
    try {
        await adminApi('/v1/admin/tenants/' + id + '/registration-fee', {
            method: 'PATCH',
            body: JSON.stringify({ paid: false, note: null }),
        });
        adminLoadTenants(admTenantsPage);
        adminLoadStats();
    } catch (e) {
        alert(e.message);
    }
}

function admOpenSubModal(tenantId, currentStatus) {
    document.getElementById('adm-modal-title').textContent = 'Abonelik — Galeri #' + tenantId;
    const opts = ['trialing', 'active', 'past_due', 'cancelled']
        .map((s) => `<option value="${s}" ${s === currentStatus ? 'selected' : ''}>${s}</option>`)
        .join('');
    document.getElementById('adm-modal-body').innerHTML = `
        <label for="adm-sub-status">Durum</label>
        <select id="adm-sub-status" style="width:100%;padding:0.55rem;border-radius:8px;border:1px solid var(--adm-border);background:var(--adm-bg);color:var(--adm-text);font:inherit">${opts}</select>
    `;
    document.getElementById('adm-modal-foot').innerHTML = `
        <button type="button" class="btn-admin-ghost" data-adm-action="modal-close">İptal</button>
        <button type="button" class="btn-admin-primary" style="width:auto" data-adm-action="sub-submit" data-tenant-id="${tenantId}">Kaydet</button>
    `;
    admShowModal();
}

async function admSubmitSub(tenantId) {
    const status = document.getElementById('adm-sub-status').value;
    try {
        await adminApi('/v1/admin/tenants/' + tenantId + '/subscription', {
            method: 'PATCH',
            body: JSON.stringify({ status }),
        });
        admCloseModal();
        adminLoadTenants(admTenantsPage);
        adminLoadStats();
    } catch (e) {
        alert(e.message);
    }
}

let admModalReturnFocusEl = null;
const ADM_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])';

function admIsModalOpen() {
    const root = document.getElementById('adm-modal-root');
    return !!root && !root.classList.contains('hidden');
}

function admShowModal() {
    const root = document.getElementById('adm-modal-root');
    if (!admIsModalOpen()) {
        const active = document.activeElement;
        admModalReturnFocusEl = active && active !== document.body ? active : null;
    }
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    const dialog = root.querySelector('.adm-modal');
    const first = dialog.querySelector('#adm-modal-body input:not([type="hidden"]), #adm-modal-body select, #adm-modal-body textarea');
    (first || dialog).focus({ preventScroll: true });
}

function admCloseModal() {
    const wasOpen = admIsModalOpen();
    document.getElementById('adm-modal-root').classList.add('hidden');
    document.getElementById('adm-modal-root').setAttribute('aria-hidden', 'true');
    if (wasOpen && admModalReturnFocusEl && document.contains(admModalReturnFocusEl)) {
        admModalReturnFocusEl.focus({ preventScroll: true });
    }
    admModalReturnFocusEl = null;
}

/** Esc ile kapat + Tab odağını diyalog içinde tut. */
document.addEventListener('keydown', (e) => {
    if (!admIsModalOpen()) return;
    if (e.key === 'Escape') {
        e.preventDefault();
        admCloseModal();
        return;
    }
    if (e.key !== 'Tab') return;
    const dialog = document.querySelector('#adm-modal-root .adm-modal');
    const els = Array.from(dialog.querySelectorAll(ADM_FOCUSABLE)).filter((el) => el.offsetParent !== null);
    if (els.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
    }
    const first = els[0];
    const last = els[els.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        e.preventDefault();
        last.focus();
    } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
        e.preventDefault();
        first.focus();
    }
});

/** Gönder düğmesini istek boyunca pasifleştirir (çift tıklama → çift kayıt engeli). */
async function admRunBusy(btn, fn) {
    if (btn?.disabled) return;
    const label = btn ? btn.textContent : '';
    if (btn) {
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.textContent = 'Kaydediliyor…';
    }
    try {
        await fn();
    } finally {
        if (btn && btn.isConnected) {
            btn.disabled = false;
            btn.removeAttribute('aria-busy');
            btn.textContent = label;
        }
    }
}

function adminTryResumeSession() {
    const token = localStorage.getItem(LS_ADMIN_TOKEN);
    if (!token) return;
    adminApi('/v1/me')
        .then((data) => {
            if (!data.user?.is_super_admin) {
                localStorage.removeItem(LS_ADMIN_TOKEN);
                return;
            }
            adminShowApp(data.user);
        })
        .catch(() => {
            localStorage.removeItem(LS_ADMIN_TOKEN);
        });
}

function handleAdminActionClick(ev) {
    const el = ev.target.closest('[data-adm-action]');
    if (!el) {
        return;
    }
    const action = el.dataset.admAction;
    const tenantId = el.dataset.tenantId != null && el.dataset.tenantId !== '' ? parseInt(el.dataset.tenantId, 10) : undefined;
    const page = el.dataset.tenantsPage != null && el.dataset.tenantsPage !== '' ? parseInt(el.dataset.tenantsPage, 10) : undefined;
    const tab = el.dataset.tab;
    const subStatus = el.dataset.subStatus;

    switch (action) {
        case 'go-tab':
            if (tab) {
                adminGoTab(tab);
            }
            break;
        case 'logout':
            adminLogout();
            break;
        case 'provision-open':
            admOpenProvisionModal();
            break;
        case 'tenants-reload':
            adminLoadTenants(admTenantsPage);
            break;
        case 'tenants-page':
            if (page != null && !Number.isNaN(page)) {
                adminLoadTenants(page);
            }
            break;
        case 'modal-close':
            admCloseModal();
            break;
        case 'provision-submit':
            admRunBusy(el, admSubmitProvision);
            break;
        case 'fee-open':
            if (tenantId != null && !Number.isNaN(tenantId)) {
                admOpenFeeModal(tenantId);
            }
            break;
        case 'fee-unpaid':
            if (tenantId != null && !Number.isNaN(tenantId)) {
                admMarkFeeUnpaid(tenantId);
            }
            break;
        case 'fee-submit':
            if (tenantId != null && !Number.isNaN(tenantId)) {
                admRunBusy(el, () => admSubmitFee(tenantId));
            }
            break;
        case 'suspend':
            if (tenantId != null && !Number.isNaN(tenantId)) {
                admSuspend(tenantId);
            }
            break;
        case 'resume':
            if (tenantId != null && !Number.isNaN(tenantId)) {
                admResume(tenantId);
            }
            break;
        case 'sub-open':
            if (tenantId != null && !Number.isNaN(tenantId)) {
                admOpenSubModal(tenantId, subStatus || 'trialing');
            }
            break;
        case 'sub-submit':
            if (tenantId != null && !Number.isNaN(tenantId)) {
                admRunBusy(el, () => admSubmitSub(tenantId));
            }
            break;
        default:
            break;
    }
}

document.body.addEventListener('click', handleAdminActionClick);

document.getElementById('adm-login-btn')?.addEventListener('click', adminLogin);
document.getElementById('adm-pass')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        adminLogin();
    }
});
document.getElementById('adm-filter-unpaid')?.addEventListener('change', () => adminLoadTenants(1));

adminTryResumeSession();

/* Vite HMR */
if (import.meta.hot) {
    import.meta.hot.accept();
}
