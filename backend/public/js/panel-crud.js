/* Galeri panel — API CRUD */
const LS_TOKEN = 'galeri_panel_token';
const LS_TENANT = 'galeri_panel_tenant';

let panelPerms = new Set();

function hasPerm(p) {
  if (!p) return true;
  return panelPerms.has(p);
}

/* ——— Enum Türkçe etiketleri ——— */
const VEHICLE_STATUS_LABELS = {
  in_stock: 'Stokta',
  sold: 'Satıldı',
  reserved: 'Rezerve',
};
const CONTACT_TYPE_LABELS = {
  customer: 'Müşteri',
  supplier: 'Tedarikçi',
  both: 'Her ikisi',
  other: 'Diğer',
};
const TREASURY_TYPE_LABELS = {
  cash: 'Kasa',
  bank: 'Banka',
  credit_card: 'Kredi Kartı',
  savings: 'Birikim',
};
const INSTRUMENT_DIRECTION_LABELS = {
  received: 'Alınan',
  given: 'Verilen',
  incoming: 'Alınan',
  outgoing: 'Verilen',
};
const INSTRUMENT_STATUS_LABELS = {
  pending: 'Bekliyor',
  paid: 'Ödendi',
  cleared: 'Tahsil edildi',
  bounced: 'Karşılıksız',
  cancelled: 'İptal',
};
const INSTRUMENT_TYPE_LABELS = {
  check: 'Çek',
  promissory_note: 'Senet',
};
const ROLE_LABELS = {
  owner: 'Sahip',
  staff: 'Personel',
  admin: 'Yönetici',
};

function labelOf(dict, value) {
  if (value === null || value === undefined || value === '') return '—';
  return dict[value] || String(value);
}
function vehicleStatusLabel(v) { return labelOf(VEHICLE_STATUS_LABELS, v); }
function contactTypeLabel(v) { return labelOf(CONTACT_TYPE_LABELS, v); }
function treasuryTypeLabel(v) { return labelOf(TREASURY_TYPE_LABELS, v); }
function instrumentDirectionLabel(v) { return labelOf(INSTRUMENT_DIRECTION_LABELS, v); }
function instrumentStatusLabel(v) { return labelOf(INSTRUMENT_STATUS_LABELS, v); }
function instrumentTypeLabel(v) { return labelOf(INSTRUMENT_TYPE_LABELS, v); }
function roleLabel(v) { return labelOf(ROLE_LABELS, v); }
function rolesLabel(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return '—';
  return arr.map(roleLabel).join(', ');
}

async function refreshPanelPermissions() {
  try {
    const d = await api('/v1/permissions');
    panelPerms = new Set((d.permissions || []).map(String));
  } catch (_) {
    panelPerms = new Set();
  }
  applyNavPermissionVisibility();
  applyDashboardQuickActionsVisibility();
}

function applyNavPermissionVisibility() {
  document.querySelectorAll('.nav-item[data-require]').forEach((el) => {
    const ok = hasPerm(el.getAttribute('data-require'));
    el.classList.toggle('hidden', !ok);
  });
  document.querySelectorAll('.nav-item[data-require-all]').forEach((el) => {
    const list = (el.getAttribute('data-require-all') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const ok = list.every((p) => hasPerm(p));
    el.classList.toggle('hidden', !ok);
  });
  document.querySelectorAll('.nav-item[data-require-any]').forEach((el) => {
    const list = (el.getAttribute('data-require-any') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const ok = list.some((p) => hasPerm(p));
    el.classList.toggle('hidden', !ok);
  });
}

function applyDashboardQuickActionsVisibility() {
  document.querySelectorAll('[data-quick-require]').forEach((el) => {
    const req = el.getAttribute('data-quick-require');
    el.classList.toggle('hidden', !hasPerm(req));
  });
}

const PAGE_META = {
  dashboard: { title: 'Ana sayfa', sub: 'Özet ve hızlı durum' },
  day_close: { title: 'Gün sonu', sub: 'Günlük alım, satış, masraf ve kasa hareketleri' },
  vehicles: { title: 'Araçlar', sub: 'Stok takibi' },
  vehicle_detail: { title: 'Araç detayı', sub: 'Araca dair tüm veriler tek ekranda' },
  vehicle_sales: { title: 'Araç satışları', sub: 'Satış kayıtları ve kasa hareketi' },
  contacts: { title: 'Cariler', sub: 'Müşteri ve tedarikçi' },
  treasury: { title: 'Kasa & banka', sub: 'Nakit ve hesap bakiyeleri' },
  expenses: { title: 'Masraflar', sub: 'Kategoriler ve gider kayıtları' },
  instruments: { title: 'Çek & senet', sub: 'Vade ve durum' },
  loans: { title: 'Krediler', sub: 'Taksit planları' },
  employees: { title: 'Personel', sub: 'Maaş ve ödemeler' },
  partners: { title: 'Ortaklar', sub: 'Paydaş kayıtları' },
  team: { title: 'Ekip & yetkiler', sub: 'Kullanıcı izinleri' },
  activity: { title: 'Aktivite günlüğü', sub: 'Denetim kayıtları' },
  profit_compare: { title: 'Kâr karşılaştırma', sub: 'İki dönem yan yana' },
  vehicle_compare: { title: 'Araç karşılaştırma', sub: 'En fazla dört araç' },
  reports: { title: 'Raporlar', sub: 'Dönem özeti ve dışa aktarım' },
  digital_wallets: { title: 'Dijital Cüzdan', sub: 'Banka/IBAN bilgileri' },
  fixed_assets: { title: 'Demirbaşlar', sub: 'Sabit kıymet takibi' },
  products: { title: 'Ürün Yönetimi', sub: 'Yedek parça & stok' },
  budgets: { title: 'Bütçe Planlama', sub: 'Kategori bazlı bütçe' },
  quotes: { title: 'Teklifler', sub: 'Fiyat teklifi hazırla' },
  recurring: { title: 'Yenilenen İşlemler', sub: 'Sabit gider/gelir ve ileri tarihli işlemler' },
  exchange_rates: { title: 'Döviz Kurları', sub: 'TL bazlı güncel kurlar' },
  search: { title: 'Hızlı Arama', sub: 'Araç, cari, personel, ortak' },
  upcoming_dues: { title: 'Yaklaşan İşler', sub: 'Sigorta, muayene, taksit, çek/senet vadeleri' },
};

/** Çoklu seçim modallarında kısa etiketler */
const TEAM_PERM_TOGGLES = [
  'financials.view',
  'treasury.view',
  'treasury.manage',
  'reports.view',
  'reports.export',
  'analytics.view',
  'audit_logs.view',
  'partners.manage',
  'users.manage',
];

const TEAM_PERM_LABELS = {
  'financials.view': 'Finansal veriler (fiyat, kâr, kasa / cari tutarları)',
  'treasury.view': 'Kasa & banka (görüntüleme)',
  'treasury.manage': 'Kasa & banka (yönetim)',
  'reports.view': 'Raporlar (görüntüleme)',
  'reports.export': 'Rapor dışa aktarım (PDF/Excel)',
  'analytics.view': 'Analiz sayfaları',
  'audit_logs.view': 'Aktivite günlüğü',
  'partners.manage': 'Ortak ekleme / düzenleme',
  'users.manage': 'Ekip ve yetki yönetimi',
};

let panelTenantsCache = [];

function currentTenantRecord() {
  const id = localStorage.getItem(LS_TENANT);
  if (!id || !panelTenantsCache.length) return null;
  return panelTenantsCache.find((t) => String(t.id) === String(id)) || null;
}

function isTenantSuspended(t) {
  if (!t) return false;
  return t.suspended_at != null && t.suspended_at !== '';
}

function updateSuspendedTenantOverlay() {
  const wrap = document.getElementById('suspended-tenant-overlay');
  const viewApp = document.getElementById('view-app');
  if (!wrap || !viewApp) return;
  const suspended = isTenantSuspended(currentTenantRecord());
  if (suspended) {
    wrap.classList.remove('hidden');
    wrap.setAttribute('aria-hidden', 'false');
    viewApp.classList.add('view-app--tenant-suspended');
  } else {
    wrap.classList.add('hidden');
    wrap.setAttribute('aria-hidden', 'true');
    viewApp.classList.remove('view-app--tenant-suspended');
  }
}

function updateTenantSwitcherUi(tenants) {
  const wrapSelect = document.getElementById('tenant-select-wrap');
  const pill = document.getElementById('tenant-single-pill');
  const nameEl = document.getElementById('tenant-single-name');
  if (!wrapSelect || !pill || !nameEl) return;
  const list = tenants && tenants.length ? tenants : [];
  if (list.length <= 1) {
    wrapSelect.classList.add('hidden');
    pill.classList.remove('hidden');
    pill.setAttribute('aria-hidden', 'false');
    nameEl.textContent = list[0]?.name || '—';
  } else {
    wrapSelect.classList.remove('hidden');
    pill.classList.add('hidden');
    pill.setAttribute('aria-hidden', 'true');
  }
}

function esc(s) {
  if (s == null || s === '') return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function d10(iso) {
  if (!iso) return '';
  return String(iso).slice(0, 10);
}

let modalEscapeHandler = null;
/** Modal açılmadan önce odakta olan öğe; kapanınca geri verilir (klavye kullanıcısı yerini kaybetmesin). */
let modalReturnFocusEl = null;
/** Kaydet düğmesi meşgulken (istek sürerken) true; Esc/arka plan tıklamasıyla kapanmayı ve çift gönderimi engeller. */
let modalSubmitInFlight = false;

const MODAL_FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function setModalWide(wide) {
  document.getElementById('modal-dialog').classList.toggle('modal-dialog--wide', !!wide);
}

function isModalOpen() {
  const root = document.getElementById('modal-root');
  return !!root && !root.classList.contains('hidden');
}

function modalFocusableEls() {
  const dialog = document.getElementById('modal-dialog');
  if (!dialog) return [];
  return Array.from(dialog.querySelectorAll(MODAL_FOCUSABLE_SELECTOR)).filter((el) => el.offsetParent !== null);
}

/** Esc ile kapat + Tab odağını diyalog içinde tut (temel focus trap). */
function bindModalEscape() {
  unbindModalEscape();
  modalEscapeHandler = (e) => {
    if (e.key === 'Escape') {
      // Fotoğraf görüntüleyici açıksa Esc önce onu kapatır (kendi dinleyicisi var).
      if (document.getElementById('lightbox')?.classList.contains('is-open')) return;
      requestCloseModal();
      return;
    }
    if (e.key !== 'Tab') return;
    const els = modalFocusableEls();
    const dialog = document.getElementById('modal-dialog');
    if (els.length === 0) {
      e.preventDefault();
      dialog?.focus();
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
  };
  document.addEventListener('keydown', modalEscapeHandler);
}

function unbindModalEscape() {
  if (modalEscapeHandler) {
    document.removeEventListener('keydown', modalEscapeHandler);
    modalEscapeHandler = null;
  }
}

/** Kullanıcı kaynaklı kapatma (Esc, arka plan, İptal): kayıt sürerken yok sayılır. */
function requestCloseModal() {
  if (modalSubmitInFlight) return;
  closeModal();
}

/* ——— Modal içi doğrulama (422) hata gösterimi ——— */

function clearModalFieldErrors() {
  const body = document.getElementById('modal-body');
  if (!body) return;
  body.querySelectorAll('.field-error').forEach((el) => el.remove());
  body.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
    el.removeAttribute('aria-invalid');
    const described = (el.getAttribute('aria-describedby') || '').split(' ').filter((id) => id && !id.startsWith('fe-'));
    if (described.length) el.setAttribute('aria-describedby', described.join(' '));
    else el.removeAttribute('aria-describedby');
  });
}

/** Modal üstündeki hata şeridi (sayfadaki #msg-app modalın arkasında kaldığı için). */
function setModalBanner(text) {
  const body = document.getElementById('modal-body');
  if (!body) return;
  let el = document.getElementById('modal-msg');
  if (!text) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'modal-msg';
    el.className = 'msg err';
    el.setAttribute('role', 'alert');
    body.insertBefore(el, body.firstChild);
  }
  el.textContent = text;
}

/** API alan adı (örn. `tax_id`) → modal içindeki input. `name`, `data-field` veya id son eki (`-tax-id`, `-tax_id`, `-tax_id`) denenir. */
function findModalFieldEl(field) {
  const body = document.getElementById('modal-body');
  if (!body || !/^[A-Za-z0-9_]+$/.test(field)) return null;
  const dashed = field.replace(/_/g, '-');
  const byAttr = body.querySelector('[name="' + field + '"], [data-field="' + field + '"]');
  if (byAttr) return byAttr;
  return (
    Array.from(body.querySelectorAll('input[id], select[id], textarea[id]')).find(
      (el) => el.id.endsWith('-' + dashed) || el.id.endsWith('-' + field),
    ) || null
  );
}

/**
 * Laravel 422 `errors` nesnesini alanların altına yazar. Eşleşmeyen alanların iletilerini döndürür
 * (çağıran bunları şeritte gösterir). Yalnızca modal açıkken çağrılır.
 */
function applyModalFieldErrors(errors) {
  clearModalFieldErrors();
  const unmatched = [];
  let firstEl = null;
  Object.entries(errors || {}).forEach(([field, msgs]) => {
    const list = (Array.isArray(msgs) ? msgs : [msgs]).filter(Boolean).map(String);
    if (!list.length) return;
    const el = findModalFieldEl(field);
    if (!el) {
      unmatched.push(...list);
      return;
    }
    const errId = 'fe-' + (el.id || field);
    const note = document.createElement('div');
    note.className = 'field-error';
    note.id = errId;
    note.setAttribute('role', 'alert');
    note.textContent = list.join(' ');
    el.insertAdjacentElement('afterend', note);
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', [el.getAttribute('aria-describedby'), errId].filter(Boolean).join(' '));
    if (!firstEl) firstEl = el;
  });
  if (firstEl) firstEl.focus();
  return { unmatched, matched: !!firstEl };
}

/**
 * Kaydet düğmesinin onclick sarmalayıcısı: çift tıklamayı engeller, istek boyunca düğmeyi pasifleştirir.
 * Mevcut `submitX()` işlevleri değişmeden çağrılır; kendi `setModalBusy` çağrıları da uyumludur.
 */
async function runModalSubmit(submitFn) {
  if (modalSubmitInFlight) return;
  modalSubmitInFlight = true;
  clearModalFieldErrors();
  setModalBanner('');
  setModalBusy(true);
  try {
    await submitFn();
  } finally {
    modalSubmitInFlight = false;
    setModalBusy(false);
  }
}

/** Tablo gövdesi: yükleniyor satırı */
function tableLoadingRow(colspan) {
  return `<tr class="row-loading"><td colspan="${colspan}">Yükleniyor…</td></tr>`;
}

/** Boş liste + isteğe bağlı CTA */
function emptyTableRow(colspan, title, hint, ctaLabel, ctaHandler) {
  const cta = ctaLabel
    ? `<button type="button" class="btn btn-primary btn-sm" style="margin-top:0.75rem" onclick="${ctaHandler}">${esc(ctaLabel)}</button>`
    : '';
  const h = hint ? `<br><span style="font-size:0.9rem">${esc(hint)}</span>` : '';
  return `<tr><td colspan="${colspan}" class="empty-state"><strong>${esc(title)}</strong>${h}${cta}</td></tr>`;
}

/* ——— Sayfalama: "Daha fazla yükle" (Laravel paginator JSON) ———
 * Tablo yapısı (thead/tbody/tr) değişmez; yalnızca tbody'nin sonuna bir "load-more" satırı eklenir.
 * Sunucu: ?per_page= (varsayılan 25, en çok 100) ve ?page=. */
const PAGED_PER_PAGE = 25;
const PAGED_DROPDOWN_PER_PAGE = 100;
const PAGED_DROPDOWN_MAX_PAGES = 10;
const pagedTables = {};

function pagedPath(path, page, perPage) {
  const sep = path.includes('?') ? '&' : '?';
  return path + sep + 'per_page=' + (perPage || PAGED_PER_PAGE) + '&page=' + page;
}

function pagedMeta(res) {
  const m = res && res.meta ? res.meta : {};
  const current = Number(res.current_page ?? m.current_page ?? 1);
  const last = Number(res.last_page ?? m.last_page ?? current);
  const total = res.total ?? m.total ?? null;
  return { current, last, total: total === null ? null : Number(total) };
}

function pagedLoadMoreRowHtml(st) {
  if (st.page >= st.lastPage) return '';
  const total = st.total === null ? '' : ' / ' + st.total;
  const label = st.busy ? 'Yükleniyor…' : 'Daha fazla yükle (' + st.loaded + total + ')';
  const err = st.error ? '<div class="load-more-error" role="alert" style="color:var(--danger,#f87171);font-size:0.85rem;margin-bottom:0.4rem">' + esc(st.error) + '</div>' : '';
  return (
    '<tr class="load-more-row"><td colspan="' + st.colspan + '" style="text-align:center;padding:0.75rem">' +
    err +
    '<button type="button" class="btn btn-ghost btn-sm" ' + (st.busy ? 'disabled aria-busy="true" ' : '') +
    'onclick="loadMorePaged(\'' + st.key + '\')">' + esc(label) + '</button></td></tr>'
  );
}

function pagedAcceptRows(st, res) {
  const meta = pagedMeta(res);
  st.page = meta.current;
  st.lastPage = meta.last;
  st.total = meta.total;
  const fresh = (res.data || []).filter((r) => r == null || r.id == null || !st.ids.has(r.id));
  fresh.forEach((r) => {
    if (r && r.id != null) st.ids.add(r.id);
  });
  st.loaded += fresh.length;
  return fresh;
}

/** İlk sayfayı yükleyip tabloyu çizer. Hata fırlatırsa çağıranın catch bloğu mesajı gösterir. */
async function renderPagedTable(cfg) {
  const colspan = (cfg.tbody.closest('table')?.querySelectorAll('thead th').length) || 1;
  const st = { cfg, key: cfg.key, colspan, page: 0, lastPage: 1, total: null, loaded: 0, ids: new Set(), busy: false, error: null };
  pagedTables[cfg.key] = st;
  const res = await api(pagedPath(cfg.path, 1));
  if (pagedTables[cfg.key] !== st) return;
  const rows = pagedAcceptRows(st, res);
  cfg.tbody.innerHTML = rows.length === 0 ? cfg.empty() : rows.map(cfg.renderRow).join('') + pagedLoadMoreRowHtml(st);
}

function pagedRefreshLoadMoreRow(st) {
  st.cfg.tbody.querySelectorAll('tr.load-more-row').forEach((tr) => tr.remove());
  st.cfg.tbody.insertAdjacentHTML('beforeend', pagedLoadMoreRowHtml(st));
}

async function loadMorePaged(key) {
  const st = pagedTables[key];
  if (!st || st.busy || st.page >= st.lastPage) return;
  st.busy = true;
  st.error = null;
  pagedRefreshLoadMoreRow(st);
  try {
    const res = await api(pagedPath(st.cfg.path, st.page + 1));
    if (pagedTables[key] !== st) return;
    const rows = pagedAcceptRows(st, res);
    st.cfg.tbody.querySelectorAll('tr.load-more-row').forEach((tr) => tr.remove());
    st.cfg.tbody.insertAdjacentHTML('beforeend', rows.map(st.cfg.renderRow).join(''));
  } catch (e) {
    st.error = e.message;
  } finally {
    st.busy = false;
    if (pagedTables[key] === st) pagedRefreshLoadMoreRow(st);
  }
}

/** Seçim kutuları için: tüm sayfaları (en çok PAGED_DROPDOWN_MAX_PAGES x 100 kayıt) birleştirir. */
async function apiAllPages(path, maxPages) {
  const limit = maxPages || PAGED_DROPDOWN_MAX_PAGES;
  const data = [];
  let page = 1;
  let last = 1;
  do {
    const res = await api(pagedPath(path, page, PAGED_DROPDOWN_PER_PAGE));
    data.push(...(res.data || []));
    last = pagedMeta(res).last;
    page += 1;
  } while (page <= last && page <= limit);
  return { data, truncated: last > limit };
}

function footSaveCancel(onPrimaryClick, primaryLabel) {
  // onPrimaryClick (örn. "submitContact()") runModalSubmit ile sarılır: çift tıklama engeli + meşgul durumu.
  return `<button type="button" class="btn btn-ghost btn-sm" id="modal-btn-cancel" onclick="requestCloseModal()">İptal</button><button type="button" class="btn btn-primary btn-sm" id="modal-btn-primary" data-default-label="${esc(primaryLabel)}" onclick="runModalSubmit(function () { return ${onPrimaryClick}; })">${esc(primaryLabel)}</button>`;
}

/**
 * Modal ayak düğmesinin (primary) meşgul durumunu yönetir.
 * - isBusy=true iken düğme pasifleşir, etiket "label" ile değişir, iptal de pasifleşir.
 * - isBusy=false çağrıldığında orijinal etikete döner ve iptal aktifleşir.
 */
function setModalBusy(isBusy, label) {
  const primary = document.getElementById('modal-btn-primary');
  const cancel = document.getElementById('modal-btn-cancel');
  if (!primary) return;
  if (isBusy) {
    primary.setAttribute('disabled', 'disabled');
    primary.classList.add('is-busy');
    primary.setAttribute('aria-busy', 'true');
    primary.innerHTML = `<span class="spinner" aria-hidden="true"></span>${esc(label || 'Kaydediliyor…')}`;
  } else {
    primary.removeAttribute('disabled');
    primary.classList.remove('is-busy');
    primary.removeAttribute('aria-busy');
    const def = primary.getAttribute('data-default-label') || 'Kaydet';
    primary.textContent = def;
  }
  if (cancel) {
    if (isBusy) cancel.setAttribute('disabled', 'disabled');
    else cancel.removeAttribute('disabled');
  }
}

function msgAuth(text, isErr) {
  const el = document.getElementById('msg-auth');
  el.textContent = text;
  el.className = 'msg ' + (isErr ? 'err' : 'ok');
  el.classList.remove('hidden');
}

function msgApp(text, isErr) {
  const el = document.getElementById('msg-app');
  if (!text) {
    el.classList.add('hidden');
    if (isModalOpen()) setModalBanner('');
    return;
  }
  el.textContent = text;
  el.className = 'msg ' + (isErr ? 'err' : 'ok');
  el.classList.remove('hidden');
  // Modal açıkken sayfa şeridi arkada kalır; hatayı modal içinde de göster.
  if (isErr && isModalOpen()) setModalBanner(text);
}

function errMsg(data, status) {
  if (typeof data?.message === 'string') return data.message;
  if (data?.errors) return Object.values(data.errors).flat().join(' ');
  return 'Hata ' + status;
}

const VALIDATION_SUMMARY_TR = 'Lütfen işaretli alanları düzeltin.';

/**
 * 422 yanıtında (modal açıkken) alan hatalarını inputların altına yazar ve kullanıcıya gösterilecek
 * özet iletiyi döndürür. Modal kapalıysa veya hata nesnesi yoksa null döner (varsayılan ileti kullanılır).
 */
function handleValidationErrors(status, data) {
  if (status !== 422 || !data?.errors || typeof data.errors !== 'object' || !isModalOpen()) return null;
  const { unmatched, matched } = applyModalFieldErrors(data.errors);
  if (unmatched.length) return (matched ? VALIDATION_SUMMARY_TR + ' ' : '') + unmatched.join(' ');
  return matched ? VALIDATION_SUMMARY_TR : null;
}

async function api(path, opts = {}) {
  const { skipTenant, ...fetchOpts } = opts;
  const token = localStorage.getItem(LS_TOKEN);
  const tenant = localStorage.getItem(LS_TENANT);
  const headers = Object.assign({ Accept: 'application/json' }, fetchOpts.headers || {});
  if (fetchOpts.body && typeof fetchOpts.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers.Authorization = 'Bearer ' + token;
  if (tenant && !skipTenant) headers['X-Tenant-Id'] = tenant;
  const res = await fetch('/api' + path, Object.assign({}, fetchOpts, { headers }));
  if (res.status === 204) {
    if (!res.ok) throw new Error('Hata ' + res.status);
    return null;
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = { message: text };
  }
  if (!res.ok) {
    const err = new Error(handleValidationErrors(res.status, data) || errMsg(data, res.status));
    err.status = res.status;
    err.errors = data && typeof data.errors === 'object' ? data.errors : null;
    throw err;
  }
  return data;
}

function showModal() {
  const root = document.getElementById('modal-root');
  const wasOpen = isModalOpen();
  if (!wasOpen) {
    const active = document.activeElement;
    modalReturnFocusEl = active && active !== document.body ? active : null;
  }
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  bindModalEscape();
  // İlk alana odaklan; yoksa diyaloğun kendisine (ekran okuyucu başlığı okur).
  const dialog = document.getElementById('modal-dialog');
  const firstField = dialog.querySelector('#modal-body input:not([type="hidden"]):not([disabled]), #modal-body select:not([disabled]), #modal-body textarea:not([disabled])');
  (firstField || dialog).focus({ preventScroll: true });
}
function closeModal() {
  unbindModalEscape();
  modalSubmitInFlight = false;
  const root = document.getElementById('modal-root');
  const wasOpen = isModalOpen();
  root.classList.add('hidden');
  root.setAttribute('aria-hidden', 'true');
  if (wasOpen && modalReturnFocusEl && document.contains(modalReturnFocusEl)) {
    modalReturnFocusEl.focus({ preventScroll: true });
  }
  modalReturnFocusEl = null;
  document.getElementById('modal-body').innerHTML = '';
  const foot = document.getElementById('modal-foot');
  foot.innerHTML = '';
  foot.classList.remove('modal-foot--single');
  setModalWide(false);
}

function showLogin() {
  document.getElementById('view-app')?.classList.remove('view-app--tenant-suspended');
  document.getElementById('suspended-tenant-overlay')?.classList.add('hidden');
  document.getElementById('suspended-tenant-overlay')?.setAttribute('aria-hidden', 'true');
  document.getElementById('tenant-select-wrap')?.classList.remove('hidden');
  document.getElementById('tenant-single-pill')?.classList.add('hidden');
  document.getElementById('tenant-single-pill')?.setAttribute('aria-hidden', 'true');
  document.getElementById('view-login').classList.remove('hidden');
  document.getElementById('view-app').classList.add('hidden');
}

async function showAppShell(user, tenants) {
  document.getElementById('view-login').classList.add('hidden');
  document.getElementById('view-app').classList.remove('hidden');
  document.getElementById('user-name').textContent = user.name;
  panelTenantsCache = Array.isArray(tenants) ? tenants.slice() : [];
  const sel = document.getElementById('sel-tenant');
  sel.innerHTML = '';
  tenants.forEach((t) => {
    const o = document.createElement('option');
    o.value = t.id;
    o.textContent = t.name;
    sel.appendChild(o);
  });
  let tid = localStorage.getItem(LS_TENANT);
  if (!tid || !tenants.some((t) => String(t.id) === tid)) tid = String(tenants[0].id);
  sel.value = tid;
  localStorage.setItem(LS_TENANT, tid);
  updateTenantSwitcherUi(tenants);
  updateSuspendedTenantOverlay();
  if (isTenantSuspended(currentTenantRecord())) {
    return;
  }
  await refreshPanelPermissions();
  goPage('dashboard');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar-overlay').classList.toggle('show');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('show');
}

function goPage(page) {
  closeSidebar();
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.page === page));
  document.querySelectorAll('.page-section').forEach((s) => s.classList.toggle('active', s.id === 'page-' + page));
  const m = PAGE_META[page] || { title: page, sub: '' };
  document.getElementById('topbar-title').textContent = m.title;
  document.getElementById('topbar-sub').textContent = m.sub;
  msgApp('');
  if (page === 'dashboard') loadDashboard();
  if (page === 'day_close') initDailyClose();
  if (page === 'vehicles') loadVehicles();
  if (page === 'vehicle_detail') {
    // Detaya doğrudan erişilirse son seçili aracı yeniden yükle; yoksa listeye dön.
    if (window.__currentVehicleId) {
      loadVehicleDetail(window.__currentVehicleId);
    } else {
      goPage('vehicles');
    }
  }
  if (page === 'vehicle_sales') loadVehicleSales();
  if (page === 'contacts') loadContacts();
  if (page === 'treasury') loadTreasury();
  if (page === 'expenses') {
    loadExpenseCategories();
    loadExpenses();
  }
  if (page === 'instruments') loadInstruments();
  if (page === 'loans') loadLoans();
  if (page === 'employees') loadEmployees();
  if (page === 'partners') loadPartners();
  if (page === 'team') loadTeamMembers();
  if (page === 'activity') loadAuditLogs(1);
  if (page === 'profit_compare') initProfitCompareDefaults();
  if (page === 'vehicle_compare') loadVehicleCompareOptions();
  if (page === 'reports') {
    syncFinancialReportDefaults();
    updateFinancialReportFormVisibility();
    updateFinancialReportExportButtons();
    loadFinancialReport();
  }
  if (page === 'digital_wallets') loadDigitalWallets();
  if (page === 'fixed_assets') loadFixedAssets();
  if (page === 'products') loadProducts();
  if (page === 'budgets') loadBudgets();
  if (page === 'quotes') loadQuotes();
  if (page === 'recurring') loadRecurringTransactions();
  if (page === 'exchange_rates') loadExchangeRates();
  if (page === 'search') runSearch(document.getElementById('search-input')?.value || '');
  if (page === 'upcoming_dues') loadUpcomingDuesPage();
}

function initProfitCompareDefaults() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const firstThis = new Date(y, m, 1);
  const lastThis = new Date(y, m + 1, 0);
  const firstPrev = new Date(y, m - 1, 1);
  const lastPrev = new Date(y, m, 0);
  const fmt = (d) => {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  };
  const aF = document.getElementById('pc-a-from');
  const aT = document.getElementById('pc-a-to');
  const bF = document.getElementById('pc-b-from');
  const bT = document.getElementById('pc-b-to');
  if (aF && !aF.value) {
    aF.value = fmt(firstThis);
    aT.value = fmt(lastThis);
    bF.value = fmt(firstPrev);
    bT.value = fmt(lastPrev);
  }
}

let auditLogsLastPage = 1;

async function loadAuditLogs(page) {
  const tb = document.getElementById('tb-audit-logs');
  const pag = document.getElementById('audit-pagination');
  if (!tb) return;
  auditLogsLastPage = page;
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const action = document.getElementById('audit-filter-action')?.value?.trim() || '';
    let q = '?page=' + encodeURIComponent(page);
    if (action) q += '&action=' + encodeURIComponent(action);
    const data = await api('/v1/audit-logs' + q);
    const rows = data.data || [];
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(5, 'Kayıt yok', 'Bu filtre için sonuç bulunamadı.', null, null)
        : rows
            .map(
              (r) =>
                `<tr><td>${esc(d10(r.created_at))} ${formatRelativeTime(r.created_at)}</td><td>${esc(r.label)}</td><td><code class="code-inline">${esc(r.action)}</code></td><td>${esc(r.user_name || '—')}</td><td>${esc(r.ip_address || '—')}</td></tr>`,
            )
            .join('');
    if (pag && data.last_page) {
      const prev = page > 1 ? page - 1 : null;
      const next = page < data.last_page ? page + 1 : null;
      pag.innerHTML = `<span class="muted">Sayfa ${data.current_page} / ${data.last_page}</span> ` +
        (prev ? `<button type="button" class="btn btn-ghost btn-sm" onclick="loadAuditLogs(${prev})">Önceki</button> ` : '') +
        (next ? `<button type="button" class="btn btn-ghost btn-sm" onclick="loadAuditLogs(${next})">Sonraki</button>` : '');
    }
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Liste yüklenemedi', e.message, null, null);
    if (pag) pag.innerHTML = '';
  }
}

async function runProfitCompare() {
  const el = document.getElementById('profit-compare-result');
  if (!el) return;
  const aFrom = document.getElementById('pc-a-from')?.value;
  const aTo = document.getElementById('pc-a-to')?.value;
  const bFrom = document.getElementById('pc-b-from')?.value;
  const bTo = document.getElementById('pc-b-to')?.value;
  if (!aFrom || !aTo || !bFrom || !bTo) {
    msgApp('Tüm tarih alanlarını doldurun.', true);
    return;
  }
  try {
    msgApp('');
    el.innerHTML = '<p class="empty">Hesaplanıyor…</p>';
    const q =
      '?a_from=' +
      encodeURIComponent(aFrom) +
      '&a_to=' +
      encodeURIComponent(aTo) +
      '&b_from=' +
      encodeURIComponent(bFrom) +
      '&b_to=' +
      encodeURIComponent(bTo);
    const d = await api('/v1/analytics/profit-compare' + q);
    const card = (label, p) =>
      `<div class="compare-metric-card card"><h4 class="compare-metric-title">${label}</h4><p class="compare-range">${esc(p.range.from)} — ${esc(p.range.to)}</p><ul class="compare-metric-list"><li><span>Satış kârı</span><strong>₺${fmt(p.profit_from_sold_vehicles)}</strong></li><li><span>Gider</span><strong>₺${fmt(p.expense_total)}</strong></li><li><span>Net tahmini</span><strong class="${p.net_estimate >= 0 ? 'text-pos' : 'text-neg'}">₺${fmt(p.net_estimate)}</strong></li><li><span>Satılan araç</span><strong>${fmtInt(p.vehicles_sold)}</strong></li></ul></div>`;
    el.innerHTML = `<div class="compare-result-grid">${card('Dönem A', d.a)}${card('Dönem B', d.b)}</div>`;
  } catch (e) {
    msgApp(e.message, true);
    el.innerHTML = '<p class="empty">Karşılaştırma alınamadı.</p>';
  }
}

async function loadVehicleCompareOptions() {
  const ids = ['vc-1', 'vc-2', 'vc-3', 'vc-4'];
  try {
    const page = await apiAllPages('/v1/vehicles');
    const rows = page.data || [];
    const opts = '<option value="">—</option>' + rows.map((v) => `<option value="${v.id}">${esc(v.plate)} (${esc(vehicleStatusLabel(v.status))})</option>`).join('');
    ids.forEach((id) => {
      const sel = document.getElementById(id);
      if (sel) sel.innerHTML = opts;
    });
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function runVehicleCompare() {
  const el = document.getElementById('vehicle-compare-result');
  if (!el) return;
  const ids = ['vc-1', 'vc-2', 'vc-3', 'vc-4']
    .map((id) => document.getElementById(id)?.value)
    .filter((v) => v);
  const uniq = [...new Set(ids)];
  if (uniq.length === 0) {
    msgApp('En az bir araç seçin.', true);
    return;
  }
  try {
    msgApp('');
    el.innerHTML = '<p class="empty">Yükleniyor…</p>';
    const d = await api('/v1/analytics/vehicle-compare?ids=' + encodeURIComponent(uniq.join(',')));
    const rows = d.vehicles || [];
    if (rows.length === 0) {
      el.innerHTML = '<p class="empty">Sonuç yok.</p>';
      return;
    }
    el.innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th>Plaka</th><th>Durum</th><th class="num">Alış</th><th class="num">Satış</th><th class="num">Masraf</th><th class="num">Tahmini kâr</th><th>KM</th></tr></thead><tbody>${rows
      .map(
        (v) =>
          `<tr><td><strong>${esc(v.plate)}</strong></td><td>${esc(vehicleStatusLabel(v.status))}</td><td class="num">${fmt(Number(v.purchase_price))}</td><td class="num">${v.sale_price != null ? fmt(Number(v.sale_price)) : '—'}</td><td class="num">${fmt(Number(v.expense_total))}</td><td class="num">${v.estimated_profit != null ? fmt(Number(v.estimated_profit)) : '—'}</td><td>${v.km != null ? fmtInt(v.km) : '—'}</td></tr>`,
      )
      .join('')}</tbody></table></div>`;
  } catch (e) {
    msgApp(e.message, true);
    el.innerHTML = '<p class="empty">Karşılaştırma alınamadı.</p>';
  }
}

async function onTenantChange() {
  const v = document.getElementById('sel-tenant').value;
  localStorage.setItem(LS_TENANT, v);
  updateSuspendedTenantOverlay();
  if (isTenantSuspended(currentTenantRecord())) {
    return;
  }
  await refreshPanelPermissions();
  goPage(document.querySelector('.page-section.active')?.id?.replace('page-', '') || 'dashboard');
}

async function doLogin() {
  const submitBtn = document.querySelector('#form-login button[type="submit"]');
  if (submitBtn && submitBtn.disabled) return; // çift gönderim engeli
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.setAttribute('aria-busy', 'true');
  }
  try {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-pass').value;
    const data = await api('/v1/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipTenant: true,
    });
    localStorage.setItem(LS_TOKEN, data.token);
    await showAppShell(data.user, data.tenants);
  } catch (e) {
    msgAuth(e.message, true);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.removeAttribute('aria-busy');
    }
  }
}

async function doLogout() {
  try {
    await api('/v1/logout', { method: 'POST' });
  } catch (_) {}
  localStorage.removeItem(LS_TOKEN);
  localStorage.removeItem(LS_TENANT);
  showLogin();
  msgApp('');
}

function fmt(n) {
  if (typeof n !== 'number') return n;
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtInt(n) {
  if (typeof n !== 'number' || Number.isNaN(n)) return String(n);
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 0 });
}

function dashFormatDateInput(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dashSyncVisibleRange() {
  const hF = document.getElementById('dash-from');
  const hT = document.getElementById('dash-to');
  const vF = document.getElementById('dash-from-visible');
  const vT = document.getElementById('dash-to-visible');
  if (vF && hF) vF.value = hF.value;
  if (vT && hT) vT.value = hT.value;
}

function updateDashMonthTitle() {
  const fromEl = document.getElementById('dash-from');
  const toEl = document.getElementById('dash-to');
  const titleEl = document.getElementById('dash-month-title');
  if (!fromEl?.value || !titleEl) return;
  if (!toEl?.value) {
    const d0 = new Date(fromEl.value + 'T12:00:00');
    const months = [
      'Ocak',
      'Şubat',
      'Mart',
      'Nisan',
      'Mayıs',
      'Haziran',
      'Temmuz',
      'Ağustos',
      'Eylül',
      'Ekim',
      'Kasım',
      'Aralık',
    ];
    titleEl.textContent = `${months[d0.getMonth()]} ${d0.getFullYear()}`;
    return;
  }
  const d0 = new Date(fromEl.value + 'T12:00:00');
  const months = [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık',
  ];
  if (fromEl.value.slice(0, 7) === toEl.value.slice(0, 7)) {
    titleEl.textContent = `${months[d0.getMonth()]} ${d0.getFullYear()}`;
  } else {
    titleEl.textContent = `${fromEl.value} — ${toEl.value}`;
  }
}

function updateDashGreeting() {
  const el = document.getElementById('dash-greeting');
  if (!el) return;
  const nameEl = document.getElementById('user-name');
  const raw = (nameEl?.textContent || '').trim();
  const name = raw && raw !== '—' ? raw : '';
  const h = new Date().getHours();
  let part = 'Merhaba';
  if (h >= 5 && h < 12) part = 'Günaydın';
  else if (h >= 12 && h < 18) part = 'İyi günler';
  else if (h >= 18 && h < 22) part = 'İyi akşamlar';
  else part = 'İyi geceler';
  el.textContent = name ? `${part}, ${name}.` : `${part}.`;
}

/** Laravel koleksiyonları bazen JSON'da dizi yerine nesne (id anahtarlı) döner; .map güvenli olsun. */
function dashAsList(v) {
  if (Array.isArray(v)) return v;
  if (v != null && typeof v === 'object') return Object.values(v);
  return [];
}

function dashKpiPeriodWord() {
  const f = document.getElementById('dash-from')?.value;
  const t = document.getElementById('dash-to')?.value;
  if (!f || !t) return 'Dönem';
  if (f.slice(0, 7) === t.slice(0, 7)) {
    const d = new Date(f + 'T12:00:00');
    const months = [
      'Ocak',
      'Şubat',
      'Mart',
      'Nisan',
      'Mayıs',
      'Haziran',
      'Temmuz',
      'Ağustos',
      'Eylül',
      'Ekim',
      'Kasım',
      'Aralık',
    ];
    return months[d.getMonth()];
  }
  return 'Dönem';
}

function dashSetMonth(year, monthIndex) {
  const from = new Date(year, monthIndex, 1);
  const to = new Date(year, monthIndex + 1, 0);
  document.getElementById('dash-from').value = dashFormatDateInput(from);
  document.getElementById('dash-to').value = dashFormatDateInput(to);
  dashSyncVisibleRange();
  updateDashMonthTitle();
}

function dashShiftMonth(delta) {
  const fromEl = document.getElementById('dash-from');
  const d = fromEl?.value ? new Date(fromEl.value + 'T12:00:00') : new Date();
  d.setMonth(d.getMonth() + delta);
  dashSetMonth(d.getFullYear(), d.getMonth());
  loadDashboard();
}

function dashResetToCurrentMonth() {
  const n = new Date();
  dashSetMonth(n.getFullYear(), n.getMonth());
  loadDashboard();
}

function dashApplyCustomRange() {
  const fv = document.getElementById('dash-from-visible');
  const tv = document.getElementById('dash-to-visible');
  if (!fv?.value || !tv?.value) {
    msgApp('Başlangıç ve bitiş tarihlerini seçin.', true);
    return;
  }
  document.getElementById('dash-from').value = fv.value;
  document.getElementById('dash-to').value = tv.value;
  updateDashMonthTitle();
  loadDashboard();
}

function renderDashKpis(d) {
  const row = document.getElementById('dash-kpi-row');
  if (!row) return;
  const p = dashKpiPeriodWord();
  const fin = hasPerm('financials.view');
  const parts = [
    `<div class="dash-kpi card"><span class="dash-kpi-label">Stoktaki araç</span><span class="dash-kpi-value">${fmtInt(Number(d.vehicles_in_stock))}</span></div>`,
    `<div class="dash-kpi card"><span class="dash-kpi-label">${p} satışı</span><span class="dash-kpi-value">${fmtInt(Number(d.vehicles_sold_in_range))}</span></div>`,
  ];
  if (fin && d.expense_total != null && d.net_estimate != null) {
    const net = Number(d.net_estimate);
    const netClass = net > 0 ? ' dash-kpi--pos' : net < 0 ? ' dash-kpi--neg' : '';
    parts.push(
      `<div class="dash-kpi card"><span class="dash-kpi-label">${p} gideri</span><span class="dash-kpi-value">₺${fmt(Number(d.expense_total))}</span></div>`,
      `<div class="dash-kpi card${netClass}"><span class="dash-kpi-label">${p} neti</span><span class="dash-kpi-value">₺${fmt(net)}</span></div>`,
    );
  } else if (!fin) {
    parts.push(
      `<div class="dash-kpi card dash-kpi--muted"><span class="dash-kpi-label">Finansal özet</span><span class="dash-kpi-value">Yetki yok</span></div>`,
    );
  }
  row.innerHTML = parts.join('');
}

/** Kompakt para formatı: 1.2M, 15K, 980 */
function compactMoney(n) {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return sign + (abs / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: abs >= 10_000_000 ? 0 : 1 }) + 'M ₺';
  }
  if (abs >= 1_000) {
    return sign + (abs / 1_000).toLocaleString('tr-TR', { maximumFractionDigits: abs >= 10_000 ? 0 : 1 }) + 'K ₺';
  }
  return sign + abs.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + ' ₺';
}

function renderDashNetLine(trend) {
  const el = document.getElementById('dash-chart-bars');
  if (!el) return;
  if (!trend?.length) {
    el.innerHTML = '<p class="dash-chart-empty">Henüz veri yok.</p>';
    return;
  }
  if (!hasPerm('financials.view')) {
    el.innerHTML =
      '<p class="dash-chart-empty">Aylık net kâr grafiği için <strong>Finansal veriler</strong> yetkisi gerekir. Sahip kullanıcı bunu <em>Ekip &amp; yetkiler</em> sayfasından açabilir.</p>';
    return;
  }

  const nets = trend.map((t) => Number(t.net) || 0);
  const rawMin = Math.min(...nets, 0);
  const rawMax = Math.max(...nets, 0);
  const pad = (rawMax - rawMin) * 0.15 || Math.max(1, Math.abs(rawMax || rawMin) * 0.2 || 1);
  const minN = rawMin < 0 ? rawMin - pad : 0;
  const maxN = rawMax > 0 ? rawMax + pad : pad;
  const span = maxN - minN || 1;

  const w = 520;
  const h = 200;
  const padL = 16;
  const padR = 16;
  const padT = 28;
  const padB = 32;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const n = trend.length;
  const step = n > 1 ? innerW / (n - 1) : 0;

  const yFor = (val) => padT + innerH - ((val - minN) / span) * innerH;
  const zeroY = yFor(0);

  const coords = trend.map((t, i) => {
    const x = padL + (n > 1 ? i * step : innerW / 2);
    const y = yFor(Number(t.net) || 0);
    return { x, y, value: Number(t.net) || 0, label: t.label };
  });

  const areaPath =
    `M ${coords[0].x.toFixed(1)} ${zeroY.toFixed(1)} ` +
    coords.map((c) => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ') +
    ` L ${coords[coords.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const baseline = `<line x1="${padL}" x2="${w - padR}" y1="${zeroY.toFixed(1)}" y2="${zeroY.toFixed(1)}" class="dash-svg-baseline"/>`;

  const points = coords
    .map((c, i) => {
      const cls = c.value >= 0 ? 'dash-svg-dot-pos' : 'dash-svg-dot-neg';
      const anchor = i === 0 ? 'start' : i === coords.length - 1 ? 'end' : 'middle';
      const valueY = c.value >= 0 ? Math.max(c.y - 8, padT + 10) : Math.min(c.y + 16, padT + innerH + padB - 18);
      const fullLabel = compactMoney(c.value);
      return `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" class="${cls}">
          <title>${esc(c.label)} · ${esc(fmt(c.value))} ₺</title>
        </circle>
        <text x="${c.x.toFixed(1)}" y="${valueY.toFixed(1)}" text-anchor="${anchor}" class="dash-svg-value">${esc(fullLabel)}</text>`;
    })
    .join('');

  const monthLabels = coords
    .map((c, i) => {
      const anchor = i === 0 ? 'start' : i === coords.length - 1 ? 'end' : 'middle';
      return `<text x="${c.x.toFixed(1)}" y="${h - 8}" text-anchor="${anchor}" class="dash-svg-label">${esc(c.label)}</text>`;
    })
    .join('');

  el.innerHTML = `<svg class="dash-svg dash-svg--line" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Aylık net kâr eğrisi">
    <defs>
      <linearGradient id="dash-line-grad" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="var(--primary)" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path d="${areaPath}" fill="url(#dash-line-grad)" stroke="none"/>
    ${baseline}
    <polyline fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${linePts}"/>
    ${points}
    ${monthLabels}
  </svg>`;
}

function renderDashExpenseDist(rows) {
  const el = document.getElementById('dash-chart-expense');
  if (!el) return;
  if (!hasPerm('financials.view')) {
    el.innerHTML = '<p class="dash-chart-empty">Gider dağılımı için finansal yetki gerekir.</p>';
    return;
  }
  if (!rows?.length) {
    el.innerHTML = '<p class="dash-chart-empty">Henüz gider kaydı yok.</p>';
    return;
  }
  const max = Math.max(...rows.map((r) => r.total), 1);
  el.innerHTML = rows
    .map(
      (r) => `
    <div class="dash-hbar">
      <span class="dash-hbar-name" title="${esc(r.name)}">${esc(r.name)}</span>
      <div class="dash-hbar-track"><div class="dash-hbar-fill" style="width:${(r.total / max) * 100}%"></div></div>
      <span class="dash-hbar-val">₺${fmt(Number(r.total))}</span>
    </div>`,
    )
    .join('');
}

function renderDashSalesBars(trend) {
  const el = document.getElementById('dash-chart-sales');
  if (!el) return;
  if (!trend?.length) {
    el.innerHTML = '<p class="dash-chart-empty">Henüz satış yok.</p>';
    return;
  }

  const counts = trend.map((t) => Number(t.sold_count) || 0);
  const totalSold = counts.reduce((a, b) => a + b, 0);
  if (totalSold === 0) {
    el.innerHTML = '<p class="dash-chart-empty">Son 6 ayda satış kaydı bulunamadı.</p>';
    return;
  }

  const maxC = Math.max(...counts, 1);
  const w = 520;
  const h = 200;
  const padL = 16;
  const padR = 16;
  const padT = 28;
  const padB = 32;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const n = trend.length;
  const slotW = innerW / n;
  const bw = Math.min(44, slotW - 10);
  const baseY = padT + innerH;

  const baseline = `<line x1="${padL}" x2="${w - padR}" y1="${baseY}" y2="${baseY}" class="dash-svg-baseline"/>`;

  const bars = trend
    .map((t, i) => {
      const count = Number(t.sold_count) || 0;
      const bh = count > 0 ? Math.max((count / maxC) * innerH, 4) : 0;
      const x = padL + i * slotW + (slotW - bw) / 2;
      const y = baseY - bh;
      const rect =
        count > 0
          ? `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" class="dash-svg-bar"><title>${esc(t.label)} · ${count} satış</title></rect>`
          : '';
      const valueY = count > 0 ? Math.max(y - 6, padT + 10) : baseY - 4;
      const valueCls = count > 0 ? 'dash-svg-value' : 'dash-svg-value dash-svg-value--muted';
      const cx = padL + i * slotW + slotW / 2;
      const value = `<text x="${cx.toFixed(1)}" y="${valueY.toFixed(1)}" text-anchor="middle" class="${valueCls}">${count}</text>`;
      return rect + value;
    })
    .join('');

  const labels = trend
    .map((t, i) => {
      const cx = padL + i * slotW + slotW / 2;
      return `<text x="${cx.toFixed(1)}" y="${h - 8}" text-anchor="middle" class="dash-svg-label">${esc(t.label)}</text>`;
    })
    .join('');

  el.innerHTML = `<svg class="dash-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Aylık satış adedi">
    ${baseline}
    ${bars}
    ${labels}
  </svg>`;
}

function formatRelativeTime(iso) {
  if (!iso) return '—';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  let s = Math.floor((Date.now() - t) / 1000);
  if (s < 0) s = 0;
  if (s < 60) return 'Az önce';
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} sa. önce`;
  if (s < 172800) return 'Dün';
  return `${Math.floor(s / 86400)} gün önce`;
}

function renderDashWidgets(d) {
  const root = document.getElementById('dash-widgets');
  if (!root) return;
  const dues = dashAsList(d.upcoming_dues);
  const acts = dashAsList(d.recent_activities);
  const sales = dashAsList(d.recent_sales);
  const moves = dashAsList(d.recent_treasury_movements);

  const bellIc =
    '<span class="dash-widget-ic dash-widget-ic--warn" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></span>';
  const docIc =
    '<span class="dash-widget-ic dash-widget-ic--info" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></span>';

  const duesBody =
    dues.length === 0
      ? '<p class="dash-widget-empty">Önümüzdeki 7 günde vadesi gelen ödeme yok.</p>'
      : `<ul class="dash-widget-list">${dues
          .map((x) => {
            const amt =
              x.amount != null && x.amount !== '' && hasPerm('financials.view')
                ? `<span class="dash-widget-li-amt">₺${fmt(Number(x.amount))}</span>`
                : '<span class="dash-widget-li-amt dash-widget-li-amt--muted">—</span>';
            return `<li><span class="dash-widget-li-main">${esc(x.title)}</span><span class="dash-widget-li-meta">${amt}<span class="dash-widget-li-date">${esc(d10(x.due_date))}</span></span></li>`;
          })
          .join('')}</ul>`;

  const actEntryIc =
    '<span class="dash-widget-activity-ic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg></span>';

  const actsBody =
    acts.length === 0
      ? '<p class="dash-widget-empty">Henüz aktivite kaydı yok.</p>'
      : `<ul class="dash-widget-list dash-widget-list--activity">${acts
          .map((x) => {
            const who = x.user_name ? ` · ${esc(x.user_name)}` : '';
            return `<li><div class="dash-widget-act-left">${actEntryIc}<span class="dash-widget-li-main">${esc(x.label)}${who}</span></div><span class="dash-widget-li-time">${formatRelativeTime(x.created_at)}</span></li>`;
          })
          .join('')}</ul>`;

  const salesBody =
    sales.length === 0
      ? `<div class="dash-widget-empty-wrap"><p class="dash-widget-empty">Henüz kayıt yok</p><button type="button" class="dash-widget-cta" onclick="goPage('vehicles'); loadVehicles();">Satış kaydı oluştur →</button></div>`
      : `<ul class="dash-widget-list">${sales
          .map(
            (x) =>
              `<li><span class="dash-widget-li-main">${esc(x.plate)}</span><span class="dash-widget-li-meta"><span class="dash-widget-li-amt">${x.sale_price != null && x.sale_price !== '' ? '₺' + fmt(Number(x.sale_price)) : '—'}</span><span class="dash-widget-li-time">${formatRelativeTime(x.sold_at)}</span></span></li>`,
          )
          .join('')}</ul>`;

  const dirLabel = (dir) => (dir === 'in' ? 'Giriş' : 'Çıkış');

  const movesBody =
    moves.length === 0
      ? `<div class="dash-widget-empty-wrap"><p class="dash-widget-empty">Henüz kayıt yok</p><button type="button" class="dash-widget-cta" onclick="goPage('treasury'); loadTreasury();">Kasa girişi yap →</button></div>`
      : `<ul class="dash-widget-list">${moves
          .map((x) => {
            const desc = x.description ? esc(x.description) : '—';
            const acc = x.account_name ? esc(x.account_name) : '—';
            const dcls = x.direction === 'in' ? 'in' : 'out';
            return `<li><span class="dash-widget-li-main"><span class="dash-widget-dir dash-widget-dir--${dcls}">${dirLabel(x.direction)}</span> ${desc} <span class="dash-widget-treasury-acc">(${acc})</span></span><span class="dash-widget-li-meta"><span class="dash-widget-li-amt">${hasPerm('financials.view') ? '₺' + fmt(Number(x.amount)) : '—'}</span><span class="dash-widget-li-time">${formatRelativeTime(x.occurred_at)}</span></span></li>`;
          })
          .join('')}</ul>`;

  root.innerHTML = `
    <div class="dash-widgets-grid">
      <article class="dash-widget card">
        <div class="dash-widget-head">${bellIc}<h3 class="dash-widget-title">Yaklaşan Vadeler</h3></div>
        <div class="dash-widget-body">${duesBody}</div>
        <div class="dash-widget-foot"><button type="button" class="dash-widget-link" onclick="goPage('instruments'); loadInstruments();">Tümünü gör →</button></div>
      </article>
      <article class="dash-widget card">
        <div class="dash-widget-head">${docIc}<h3 class="dash-widget-title">Son Aktiviteler</h3></div>
        <div class="dash-widget-body">${actsBody}</div>
        <div class="dash-widget-foot"><button type="button" class="dash-widget-link" onclick="goPage('activity'); loadAuditLogs(1);">Tümünü gör →</button></div>
      </article>
      <article class="dash-widget card">
        <div class="dash-widget-head"><h3 class="dash-widget-title">Son Satışlar</h3></div>
        <div class="dash-widget-body">${salesBody}</div>
        <div class="dash-widget-foot"><button type="button" class="dash-widget-link" onclick="goPage('vehicles'); loadVehicles();">Tümünü gör →</button></div>
      </article>
      <article class="dash-widget card">
        <div class="dash-widget-head"><h3 class="dash-widget-title">Son Kasa Hareketleri</h3></div>
        <div class="dash-widget-body">${movesBody}</div>
        <div class="dash-widget-foot"><button type="button" class="dash-widget-link" onclick="goPage('treasury'); loadTreasury();">Tümünü gör →</button></div>
      </article>
    </div>`;
}

function renderDashMiniLists(d) {
  const recEl = document.getElementById('dash-list-receivable');
  const payEl = document.getElementById('dash-list-payable');
  const treEl = document.getElementById('dash-list-treasury');
  const fin = hasPerm('financials.view');
  const linesR = fin ? dashAsList(d.receivable_lines) : [];
  const linesP = fin ? dashAsList(d.payable_lines) : [];
  const tre = fin ? dashAsList(d.treasury_preview) : [];

  if (recEl) {
    recEl.innerHTML =
      linesR.length === 0
        ? '<p class="dash-mini-empty">Açık alacak kaydı yok.</p>'
        : `<p class="dash-mini-heading">Alacaklar</p><ul class="dash-mini-ul">${linesR.map((l) => `<li><span class="dash-mini-name">${esc(l.name)}</span><span class="dash-mini-amt dash-mini-amt--pos">₺${fmt(Number(l.balance))}</span></li>`).join('')}</ul>`;
  }
  if (payEl) {
    payEl.innerHTML =
      linesP.length === 0
        ? ''
        : `<p class="dash-mini-heading">Borçlar</p><ul class="dash-mini-ul">${linesP.map((l) => `<li><span class="dash-mini-name">${esc(l.name)}</span><span class="dash-mini-amt dash-mini-amt--neg">₺${fmt(Number(l.balance))}</span></li>`).join('')}</ul>`;
  }
  if (treEl) {
    treEl.innerHTML =
      tre.length === 0
        ? '<p class="dash-mini-empty">Hesap kaydı yok.</p>'
        : `<ul class="dash-mini-ul">${tre.map((l) => `<li><span class="dash-mini-name">${esc(l.name)} <span class="dash-mini-type">${esc(treasuryTypeLabel(l.type))}</span></span><span class="dash-mini-amt">₺${fmt(Number(l.balance))}</span></li>`).join('')}</ul>`;
  }
}

function dashSetDashboardLoading() {
  const row = document.getElementById('dash-kpi-row');
  if (row) row.innerHTML = '<div class="dash-loading card">Özet yükleniyor…</div>';
  ['dash-chart-bars', 'dash-chart-expense', 'dash-chart-sales'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '<p class="dash-chart-empty">Yükleniyor…</p>';
  });
  const wEl = document.getElementById('dash-widgets');
  if (wEl) {
    wEl.innerHTML =
      '<div class="dash-widgets-grid dash-widgets-grid--loading"><p class="dash-widget-loading">Kartlar yükleniyor…</p></div>';
  }
}

async function loadDashboard() {
  const pl = document.getElementById('dash-period-label');
  try {
    msgApp('');
    dashSyncVisibleRange();
    updateDashMonthTitle();
    updateDashGreeting();
    dashSetDashboardLoading();
    const fromEl = document.getElementById('dash-from');
    const toEl = document.getElementById('dash-to');
    let q = '';
    if (fromEl?.value && toEl?.value) {
      q = '?from=' + encodeURIComponent(fromEl.value) + '&to=' + encodeURIComponent(toEl.value);
    }
    const d = await api('/v1/dashboard' + q);
    const finBottom = document.getElementById('dash-financial-bottom');
    if (finBottom) finBottom.classList.toggle('hidden', !hasPerm('financials.view'));
    if (pl && d.range) {
      pl.textContent = `Seçilen dönem: ${d.range.from} — ${d.range.to}`;
    }
    renderDashKpis(d);
    const trend = dashAsList(d.trend);
    const expenseByCategory = dashAsList(d.expense_by_category);
    renderDashNetLine(trend);
    renderDashExpenseDist(expenseByCategory);
    renderDashSalesBars(trend);
    renderDashMiniLists(d);
    renderDashWidgets(d);
  } catch (e) {
    msgApp(e.message, true);
    const row = document.getElementById('dash-kpi-row');
    if (row) row.innerHTML = '<div class="dash-loading card dash-loading--err">Özet yüklenemedi. Tarihleri kontrol edip yenileyin.</div>';
    ['dash-chart-bars', 'dash-chart-expense', 'dash-chart-sales'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<p class="dash-chart-empty">Veri alınamadı.</p>';
    });
    const wEl = document.getElementById('dash-widgets');
    if (wEl) wEl.innerHTML = '';
  }
}

/* ——— Vehicles ——— */
async function loadVehicles() {
  const tb = document.getElementById('tb-vehicles');
  const fin = hasPerm('financials.view');
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    await renderPagedTable({
      key: 'tb-vehicles',
      tbody: tb,
      path: '/v1/vehicles',
      empty: () => emptyTableRow(5, 'Henüz araç yok', 'İlk kaydı ekleyerek başlayın.', 'Yeni araç', 'openVehicleModal()'),
      renderRow: (v) =>
                `<tr class="row-link" onclick="openVehicleDetail(${v.id})" tabindex="0" role="button" aria-label="${esc(v.plate)} aracının detayları" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openVehicleDetail(${v.id});}"><td><strong>${esc(v.plate)}</strong></td><td>${esc(vehicleStatusLabel(v.status))}</td><td class="num">${fin && v.purchase_price != null ? fmt(Number(v.purchase_price)) : '—'}</td><td class="num">${fin && v.sale_price != null ? fmt(Number(v.sale_price)) : '—'}</td><td class="td-actions" onclick="event.stopPropagation()"><button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();openVehicleModal(${v.id})" aria-label="Bu aracı düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="event.stopPropagation();deleteVehicle(${v.id})" aria-label="Bu aracı sil">Sil</button></td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Liste yüklenemedi', e.message, null, null);
  }
}

function openVehicleDetail(id) {
  window.__currentVehicleId = Number(id);
  goPage('vehicle_detail');
}

const VEHICLE_PAYMENT_METHOD_LABELS = {
  cash: 'Nakit',
  bank_transfer: 'Havale/EFT',
  credit: 'Vadeli',
  mixed: 'Karma',
};

function fmtDate(v) {
  if (!v) return '—';
  try {
    const d = new Date(v);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch (_) { return '—'; }
}

function fmtDateTime(v) {
  if (!v) return '—';
  try {
    const d = new Date(v);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch (_) { return '—'; }
}

function fmtMoneyOrDash(v) {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  if (!isFinite(n)) return '—';
  return fmt(n) + ' ₺';
}

function vdetailField(label, value, extraClass) {
  const v = (value === null || value === undefined || value === '') ? '<span class="vdetail-value--muted">—</span>' : value;
  const cls = ['vdetail-value', extraClass].filter(Boolean).join(' ');
  return `<div class="vdetail-field"><span class="vdetail-label">${esc(label)}</span><span class="${cls}">${v}</span></div>`;
}

function insuranceExpiryChip(endIso) {
  if (!endIso) return '<span class="vdetail-value--muted">Poliçe bitiş tarihi yok</span>';
  const end = new Date(endIso);
  if (isNaN(end.getTime())) return '<span class="vdetail-value--muted">Geçersiz tarih</span>';
  const now = new Date();
  const days = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
  if (days < 0) return `<span class="vdetail-chip vdetail-chip--danger">${Math.abs(days)} gün önce bitti</span>`;
  if (days <= 30) return `<span class="vdetail-chip vdetail-chip--warn">${days} gün kaldı</span>`;
  return `<span class="vdetail-chip vdetail-chip--ok">${days} gün kaldı</span>`;
}

async function loadVehicleDetail(id) {
  const body = document.getElementById('vdetail-body');
  const actions = document.getElementById('vdetail-actions');
  if (!body) return;
  body.innerHTML = '<p class="card-lead" style="padding: var(--space-4) var(--space-5)">Yükleniyor…</p>';
  if (actions) actions.innerHTML = '';
  try {
    const res = await api('/v1/vehicles/' + id);
    const vehicle = res.vehicle ?? res;
    const computedProfit = res.computed_profit ?? null;
    const expenseTotal = res.expense_total ?? null;
    const maintenanceTotal = res.maintenance_total ?? null;
    const share = res.share ?? null;
    const maintenance = Array.isArray(vehicle.maintenance_records) ? vehicle.maintenance_records : [];
    const fin = hasPerm('financials.view');
    const canManage = hasPerm('vehicles.manage');
    const sale = vehicle.sale ?? null;
    const expenses = Array.isArray(vehicle.expenses) ? vehicle.expenses : [];
    const photos = Array.isArray(vehicle.photos) ? vehicle.photos : [];
    const documents = Array.isArray(vehicle.documents) ? vehicle.documents : [];

    window.__currentVehicleShare = share;

    document.getElementById('topbar-sub').textContent = vehicle.plate
      ? `${vehicle.plate} · ${vehicleStatusLabel(vehicle.status)}`
      : 'Araca dair tüm veriler tek ekranda';

    if (actions) {
      const shareEnabled = !!(share && share.enabled);
      const shareLabel = shareEnabled ? 'Paylaşımı yönet' : 'Paylaş';
      const shareClass = shareEnabled ? 'btn btn-secondary btn-sm' : 'btn btn-ghost btn-sm';
      actions.innerHTML = `
        <button type="button" class="${shareClass}" onclick="openVehicleShareModal(${vehicle.id})">${shareEnabled ? '🔗 ' : ''}${shareLabel}</button>
        ${canManage ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openVehicleModal(${vehicle.id})">Düzenle</button>` : ''}
        ${canManage && vehicle.status === 'in_stock' && hasPerm('vehicle_sales.manage') ? `<button type="button" class="btn btn-primary btn-sm" onclick="openVehicleSaleModal()">Satışa çıkar</button>` : ''}
      `;
    }

    const profitTone = computedProfit == null ? '' : (Number(computedProfit) >= 0 ? 'vdetail-value--pos' : 'vdetail-value--neg');

    body.innerHTML = `
      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Özet</h3>
        <div class="vdetail-kpis">
          <div class="vdetail-kpi"><span class="k-label">Durum</span><span class="k-value">${esc(vehicleStatusLabel(vehicle.status))}</span></div>
          <div class="vdetail-kpi"><span class="k-label">Alış</span><span class="k-value">${fin ? fmtMoneyOrDash(vehicle.purchase_price) : '—'}</span></div>
          <div class="vdetail-kpi"><span class="k-label">Satış</span><span class="k-value">${fin ? fmtMoneyOrDash(vehicle.sale_price) : '—'}</span></div>
          <div class="vdetail-kpi"><span class="k-label">Masraf toplamı</span><span class="k-value">${fin ? fmtMoneyOrDash(expenseTotal) : '—'}</span></div>
          <div class="vdetail-kpi"><span class="k-label">Tahmini kâr</span><span class="k-value ${profitTone}">${fin ? fmtMoneyOrDash(computedProfit) : '—'}</span></div>
        </div>
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Genel bilgiler</h3>
        <div class="vdetail-grid">
          ${vdetailField('Plaka', `<strong>${esc(vehicle.plate ?? '—')}</strong>`)}
          ${vdetailField('Şasi (VIN)', esc(vehicle.vin ?? ''))}
          ${vdetailField('KM', vehicle.km != null ? fmtInt(Number(vehicle.km)) : '')}
          ${vdetailField('Alış fatura no', esc(vehicle.purchase_invoice_no ?? ''))}
          ${vdetailField('Alış tarihi', fmtDate(vehicle.purchased_at))}
          ${vdetailField('Satış tarihi', fmtDate(vehicle.sold_at))}
        </div>
        ${vehicle.notes ? `<div style="margin-top: var(--space-3)"><span class="vdetail-label">Notlar</span><div class="vdetail-notes">${esc(vehicle.notes)}</div></div>` : ''}
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Trafik sigortası</h3>
        <div class="vdetail-grid">
          ${vdetailField('Şirket', esc(vehicle.traffic_insurance_company ?? ''))}
          ${vdetailField('Poliçe no', esc(vehicle.traffic_insurance_policy_no ?? ''))}
          ${vdetailField('Başlangıç', fmtDate(vehicle.traffic_insurance_starts_on))}
          ${vdetailField('Bitiş', fmtDate(vehicle.traffic_insurance_ends_on))}
          ${vdetailField('Durum', insuranceExpiryChip(vehicle.traffic_insurance_ends_on))}
        </div>
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Kasko</h3>
        <div class="vdetail-grid">
          ${vdetailField('Şirket', esc(vehicle.casco_company ?? ''))}
          ${vdetailField('Poliçe no', esc(vehicle.casco_policy_no ?? ''))}
          ${vdetailField('Başlangıç', fmtDate(vehicle.casco_starts_on))}
          ${vdetailField('Bitiş', fmtDate(vehicle.casco_ends_on))}
          ${vdetailField('Durum', insuranceExpiryChip(vehicle.casco_ends_on))}
        </div>
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Muayene &amp; vergi</h3>
        <div class="vdetail-grid">
          ${vdetailField('Muayene geçerlilik bitişi', fmtDate(vehicle.inspection_valid_until))}
          ${vdetailField('Muayene durumu', insuranceExpiryChip(vehicle.inspection_valid_until))}
          ${vdetailField('MTV / vergi hatırlatma', fmtDate(vehicle.motor_vehicle_tax_due_on))}
          ${vdetailField('Hatırlatma durumu', insuranceExpiryChip(vehicle.motor_vehicle_tax_due_on))}
        </div>
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Satış bilgisi</h3>
        ${sale ? `
          <div class="vdetail-grid">
            ${vdetailField('Müşteri', esc(sale.contact ? sale.contact.name : '—'))}
            ${vdetailField('Fatura no', esc(sale.sale_invoice_no ?? ''))}
            ${vdetailField('Tutar', fin ? fmtMoneyOrDash(sale.sale_price) : '—', 'vdetail-value--num')}
            ${vdetailField('Satış tarihi', fmtDateTime(sale.sold_at))}
            ${vdetailField('Ödeme yöntemi', esc(VEHICLE_PAYMENT_METHOD_LABELS[sale.payment_method] ?? sale.payment_method ?? ''))}
            ${vdetailField('Kasa/Banka', esc(sale.treasury_account ? sale.treasury_account.name : '—'))}
          </div>
          ${sale.notes ? `<div style="margin-top: var(--space-3)"><span class="vdetail-label">Satış notu</span><div class="vdetail-notes">${esc(sale.notes)}</div></div>` : ''}
        ` : '<p class="vdetail-value--muted" style="margin:0">Bu araç için satış kaydı yok.</p>'}
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Hasar &amp; boya</h3>
        ${renderVehicleConditionSection(vehicle)}
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Bakım geçmişi <span class="card-subcount">${maintenance.length} kayıt${fin && maintenanceTotal != null ? ` · toplam ${fmtMoneyOrDash(maintenanceTotal)}` : ''}</span>
          ${canManage ? `<button type="button" class="btn btn-ghost btn-sm" style="margin-left:auto" onclick="openVehicleMaintenanceModal(${vehicle.id})">+ Bakım ekle</button>` : ''}
        </h3>
        ${renderVehicleMaintenanceList(vehicle.id, maintenance, fin, canManage)}
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Masraflar <span class="card-subcount">${expenses.length} kayıt${fin && expenseTotal != null ? ` · toplam ${fmtMoneyOrDash(expenseTotal)}` : ''}</span></h3>
        ${expenses.length === 0
          ? '<p class="vdetail-value--muted" style="margin:0">Bu araca ait masraf kaydı yok.</p>'
          : `<div class="table-wrap"><table class="data">
              <thead><tr><th scope="col">Tarih</th><th scope="col">Kategori</th><th scope="col">Kasa/Banka</th><th scope="col">Açıklama</th><th scope="col" class="num">Tutar</th></tr></thead>
              <tbody>${expenses.map((e) => `
                <tr>
                  <td>${fmtDate(e.occurred_at)}</td>
                  <td>${esc(e.category ? e.category.name : '—')}</td>
                  <td>${esc(e.treasury_account ? e.treasury_account.name : '—')}</td>
                  <td>${esc(e.description ?? '')}</td>
                  <td class="num">${fin ? fmtMoneyOrDash(e.amount) : '—'}</td>
                </tr>`).join('')}</tbody>
            </table></div>`}
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Fotoğraflar <span class="card-subcount">${photos.length} adet</span></h3>
        ${photos.length === 0
          ? '<p class="vdetail-value--muted" style="margin:0">Bu araç için fotoğraf yüklenmemiş.</p>'
          : (() => {
              window.__lightboxPhotos = photos.map((p) => ({ url: p.url, name: p.original_name || 'Araç fotoğrafı' }));
              return `<div class="photo-grid">${photos.map((p, idx) => `
              <figure class="photo-thumb">
                <a href="${esc(p.url)}" onclick="event.preventDefault(); openLightbox(${idx})" aria-label="Fotoğrafı büyüt">
                  <img src="${esc(p.url)}" alt="${esc(p.original_name || 'Araç fotoğrafı')}" loading="lazy">
                </a>
                ${p.original_name ? `<figcaption>${esc(p.original_name)}</figcaption>` : ''}
              </figure>`).join('')}</div>`;
            })()}
      </section>

      <section class="vdetail-section">
        <h3 class="vdetail-section-title">Belgeler <span class="card-subcount">${documents.length} adet</span></h3>
        <div id="vd-docs-list">${renderVehicleDocs(vehicle.id, documents, canManage)}</div>
        ${canManage
          ? `<label for="vd-docs-input" class="file-picker">
              <input type="file" id="vd-docs-input" accept=".pdf,image/jpeg,image/png,image/heic,image/heif" multiple onchange="uploadVehicleDocumentsFromDetail(${vehicle.id}, this)">
              <span>Belge yükle (PDF/JPG/PNG)</span>
            </label>`
          : ''}
      </section>
    `;
  } catch (e) {
    body.innerHTML = `<p class="modal-hint" style="padding: var(--space-4) var(--space-5); color: var(--danger)">Detay yüklenemedi: ${esc(e && e.message ? e.message : String(e))}</p>`;
  }
}

function renderVehicleDocs(vehicleId, docs, canManage) {
  if (!docs || docs.length === 0) {
    return '<p class="vdetail-value--muted" style="margin:0">Bu araç için belge yüklenmemiş.</p>';
  }
  return `<ul style="list-style:none;padding:0;margin:0 0 var(--space-2);display:flex;flex-direction:column;gap:6px">${docs
    .map(
      (d) => `
        <li style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface-raise)">
          <a href="${esc(d.url)}" target="_blank" rel="noopener" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.original_name || 'Belge')}</a>
          ${canManage ? `<button type="button" class="btn btn-danger btn-sm" onclick="deleteVehicleDocumentFromDetail(${vehicleId}, ${d.id})" aria-label="Belgeyi sil">Sil</button>` : ''}
        </li>`,
    )
    .join('')}</ul>`;
}

async function uploadVehicleDocumentsFromDetail(vehicleId, inputEl) {
  const files = Array.from(inputEl.files || []);
  if (files.length === 0) return;
  const fd = new FormData();
  files.forEach((f) => fd.append('documents[]', f));
  try {
    await api('/v1/vehicles/' + vehicleId + '/documents', { method: 'POST', body: fd });
    const dres = await api('/v1/vehicles/' + vehicleId + '/documents');
    const list = document.getElementById('vd-docs-list');
    if (list) list.innerHTML = renderVehicleDocs(vehicleId, dres.data || [], hasPerm('vehicles.manage'));
    inputEl.value = '';
    msgApp('Belge yüklendi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteVehicleDocumentFromDetail(vehicleId, docId) {
  if (!confirm('Bu belge silinsin mi?')) return;
  try {
    await api('/v1/vehicles/' + vehicleId + '/documents/' + docId, { method: 'DELETE' });
    const dres = await api('/v1/vehicles/' + vehicleId + '/documents');
    const list = document.getElementById('vd-docs-list');
    if (list) list.innerHTML = renderVehicleDocs(vehicleId, dres.data || [], hasPerm('vehicles.manage'));
    msgApp('Belge silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function openVehicleModal(id) {
  let v = {};
  let photos = [];
  if (id) {
    const res = await api('/v1/vehicles/' + id);
    v = res.vehicle ?? res;
    photos = (v && Array.isArray(v.photos)) ? v.photos : [];
  }
  const fin = hasPerm('financials.view');
  const canManage = hasPerm('vehicles.manage');
  const priceBlock = fin
    ? `<div><label for="vf-pprice">Alış fiyatı *</label><input type="number" step="0.01" id="vf-pprice" value="${v.purchase_price ?? ''}"></div>`
    : `<p class="modal-hint" style="grid-column:1/-1">Alış fiyatını yalnızca <strong>Finansal veriler</strong> yetkisi olan kullanıcılar görebilir ve düzenleyebilir. Kayıt alış fiyatı sistemde 0 olarak tutulur; yetkili kullanıcı sonra güncelleyebilir.</p>`;
  document.getElementById('modal-title').textContent = id ? 'Araç düzenle' : 'Yeni araç';
  document.getElementById('modal-body').innerHTML = `
    <p class="modal-hint">Zorunlu alanlar * ile işaretlidir. Satış işlemleri <strong>Araç Satışları</strong> sayfasından yapılır; araç kaydı sırasında satış bilgisi girilmez.</p>
    <input type="hidden" id="vf-id" value="${id || ''}">
    <nav class="vehicle-form-tabs" role="tablist" aria-label="Araç formu sekmeleri">
      <button type="button" class="vehicle-form-tab is-active" data-pane="genel" onclick="switchVehicleFormTab('genel')" role="tab">Genel</button>
      <button type="button" class="vehicle-form-tab" data-pane="sigorta" onclick="switchVehicleFormTab('sigorta')" role="tab">Sigorta &amp; evrak</button>
      <button type="button" class="vehicle-form-tab" data-pane="durum" onclick="switchVehicleFormTab('durum')" role="tab">Hasar &amp; boya</button>
      <button type="button" class="vehicle-form-tab" data-pane="foto" onclick="switchVehicleFormTab('foto')" role="tab">Fotoğraflar</button>
    </nav>

    <div class="vehicle-form-pane is-active" data-pane="genel" role="tabpanel">
      <div class="modal-form-grid modal-form-grid--2">
        <div><label for="vf-plate">Plaka *</label><input id="vf-plate" value="${esc(v.plate)}" autocomplete="off"></div>
        <div><label for="vf-vin">Şasi (VIN)</label><input id="vf-vin" value="${esc(v.vin)}" autocomplete="off"></div>
        <div><label for="vf-km">KM</label><input type="number" id="vf-km" value="${v.km ?? ''}"></div>
        <div><label for="vf-pinv">Alış fatura no</label><input id="vf-pinv" value="${esc(v.purchase_invoice_no)}"></div>
        ${priceBlock}
        <div><label for="vf-purchased">Alış tarihi</label><input type="date" id="vf-purchased" value="${d10(v.purchased_at)}"></div>
        <div style="grid-column:1/-1"><label for="vf-notes">Notlar</label><input id="vf-notes" value="${esc(v.notes)}"></div>
      </div>
    </div>

    <div class="vehicle-form-pane" data-pane="sigorta" role="tabpanel">
      <div class="modal-form-grid modal-form-grid--2">
        <div class="modal-section-title" style="grid-column:1/-1">Trafik sigortası (opsiyonel)</div>
        <div><label for="vf-ti-co">Sigorta şirketi</label><input id="vf-ti-co" value="${esc(v.traffic_insurance_company)}"></div>
        <div><label for="vf-ti-pol">Poliçe no</label><input id="vf-ti-pol" value="${esc(v.traffic_insurance_policy_no)}"></div>
        <div><label for="vf-ti-from">Başlangıç</label><input type="date" id="vf-ti-from" value="${d10(v.traffic_insurance_starts_on)}"></div>
        <div><label for="vf-ti-to">Bitiş</label><input type="date" id="vf-ti-to" value="${d10(v.traffic_insurance_ends_on)}"></div>
        <div class="modal-section-title" style="grid-column:1/-1">Kasko (opsiyonel)</div>
        <div><label for="vf-ca-co">Sigorta şirketi</label><input id="vf-ca-co" value="${esc(v.casco_company)}"></div>
        <div><label for="vf-ca-pol">Poliçe no</label><input id="vf-ca-pol" value="${esc(v.casco_policy_no)}"></div>
        <div><label for="vf-ca-from">Başlangıç</label><input type="date" id="vf-ca-from" value="${d10(v.casco_starts_on)}"></div>
        <div><label for="vf-ca-to">Bitiş</label><input type="date" id="vf-ca-to" value="${d10(v.casco_ends_on)}"></div>
        <div class="modal-section-title" style="grid-column:1/-1">Muayene &amp; vergi (hatırlatma)</div>
        <div><label for="vf-insp">Muayene geçerlilik bitişi</label><input type="date" id="vf-insp" value="${d10(v.inspection_valid_until)}"></div>
        <div><label for="vf-mtv">MTV / vergi hatırlatma tarihi</label><input type="date" id="vf-mtv" value="${d10(v.motor_vehicle_tax_due_on)}"></div>
      </div>
    </div>

    <div class="vehicle-form-pane" data-pane="durum" role="tabpanel">
      ${renderVehicleConditionFormPane(v)}
    </div>

    <div class="vehicle-form-pane" data-pane="foto" role="tabpanel">
      <p class="modal-hint">JPG, PNG, WebP veya HEIC. Dosya başına en fazla 8 MB, araç başına 20 fotoğraf.</p>
      <div id="vf-photos-existing" class="photo-grid" aria-label="Mevcut fotoğraflar">${renderVehiclePhotoThumbs(id, photos, canManage)}</div>
      ${canManage
        ? `<label for="vf-photos" class="file-picker">
            <input type="file" id="vf-photos" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple onchange="previewVehiclePhotos(event)">
            <span>Fotoğraf seç</span>
          </label>
          <div id="vf-photos-preview" class="photo-grid photo-grid--preview" aria-label="Yüklenmeye hazır fotoğraflar"></div>
          <div id="vf-upload-progress" class="upload-progress hidden" role="status" aria-live="polite">
            <div class="upload-progress-bar"><div class="upload-progress-bar-fill" id="vf-upload-progress-bar"></div></div>
            <div class="upload-progress-text" id="vf-upload-progress-text">Yükleniyor…</div>
          </div>`
        : ''}
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitVehicle()', 'Kaydet');
  setModalWide(true);
  showModal();
}

window.switchVehicleFormTab = function switchVehicleFormTab(name) {
  document.querySelectorAll('.vehicle-form-tab').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.pane === name);
  });
  document.querySelectorAll('.vehicle-form-pane').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.pane === name);
  });
};

const BODY_PANELS = [
  ['on_tampon', 'Ön tampon'],
  ['arka_tampon', 'Arka tampon'],
  ['motor_kaputu', 'Motor kaputu'],
  ['bagaj_kaputu', 'Bagaj kaputu'],
  ['tavan', 'Tavan'],
  ['on_panel', 'Ön panel'],
  ['on_sol_camurluk', 'Ön sol çamurluk'],
  ['on_sag_camurluk', 'Ön sağ çamurluk'],
  ['on_sol_kapi', 'Ön sol kapı'],
  ['on_sag_kapi', 'Ön sağ kapı'],
  ['arka_sol_kapi', 'Arka sol kapı'],
  ['arka_sag_kapi', 'Arka sağ kapı'],
  ['arka_sol_camurluk', 'Arka sol çamurluk'],
  ['arka_sag_camurluk', 'Arka sağ çamurluk'],
  ['orta_direk_sol', 'Orta direk sol'],
  ['orta_direk_sag', 'Orta direk sağ'],
];

const BODY_STATE_LABEL = {
  original: 'Orijinal',
  painted: 'Boyalı',
  local_paint: 'Lokal boya',
  replaced: 'Değişen',
  damaged: 'Hasarlı',
};

function vehicleConditionEnumOptions(current, options) {
  return options.map(([val, label]) =>
    `<option value="${val}"${current === val ? ' selected' : ''}>${label}</option>`
  ).join('');
}

function renderVehicleConditionFormPane(v) {
  const bc = (v && v.body_condition && typeof v.body_condition === 'object') ? v.body_condition : {};
  const accidentOpts = [['', '—'], ['none', 'Kaza kaydı yok'], ['minor', 'Hafif hasar'], ['major', 'Ağır hasar'], ['unknown', 'Bilinmiyor']];
  const chassisOpts = [['', '—'], ['original', 'Orijinal'], ['replaced', 'Değişmiş'], ['damaged', 'Hasarlı'], ['unknown', 'Bilinmiyor']];
  const engineOpts = [['', '—'], ['original', 'Orijinal'], ['overhaul', 'Revize'], ['replaced', 'Değişmiş'], ['unknown', 'Bilinmiyor']];
  const serviceOpts = [['', '—'], ['authorized', 'Yetkili servis'], ['mixed', 'Karma'], ['specialist', 'Özel servis'], ['unknown', 'Bilinmiyor']];
  const stateOpts = [['', '—'], ['original', 'Orijinal'], ['painted', 'Boyalı'], ['local_paint', 'Lokal boya'], ['replaced', 'Değişen'], ['damaged', 'Hasarlı']];

  const panelRows = BODY_PANELS.map(([key, label]) => `
    <label class="body-panel-row">
      <span class="bp-name" title="${label}">${label}</span>
      <select id="vf-bc-${key}" data-panel="${key}">
        ${vehicleConditionEnumOptions(bc[key] || '', stateOpts)}
      </select>
    </label>
  `).join('');

  return `
    <div class="modal-form-grid modal-form-grid--2">
      <div class="modal-section-title" style="grid-column:1/-1">Ekspertiz özeti</div>
      <div><label for="vf-accident">Kaza kaydı</label><select id="vf-accident">${vehicleConditionEnumOptions(v.accident_record || '', accidentOpts)}</select></div>
      <div><label for="vf-damage">Tramer / hasar kaydı (₺)</label><input type="number" step="0.01" id="vf-damage" value="${v.damage_record ?? ''}" inputmode="decimal"></div>
      <div><label for="vf-chassis">Şasi durumu</label><select id="vf-chassis">${vehicleConditionEnumOptions(v.chassis_status || '', chassisOpts)}</select></div>
      <div><label for="vf-engine">Motor durumu</label><select id="vf-engine">${vehicleConditionEnumOptions(v.engine_status || '', engineOpts)}</select></div>
      <div><label for="vf-service-history">Servis geçmişi</label><select id="vf-service-history">${vehicleConditionEnumOptions(v.service_history || '', serviceOpts)}</select></div>
      <div><label for="vf-keys">Anahtar sayısı</label><input type="number" min="0" max="10" id="vf-keys" value="${v.key_count ?? ''}"></div>
      <div><label for="vf-exp-at">Son ekspertiz tarihi</label><input type="date" id="vf-exp-at" value="${d10(v.last_expertise_at)}"></div>
      <div><label for="vf-exp-co">Ekspertiz firması</label><input id="vf-exp-co" value="${esc(v.last_expertise_company)}"></div>
      <div><label for="vf-exp-no">Ekspertiz rapor no</label><input id="vf-exp-no" value="${esc(v.last_expertise_report_no)}"></div>
      <div><label for="vf-warr">Garanti bitiş</label><input type="date" id="vf-warr" value="${d10(v.warranty_expires_on)}"></div>
      <div class="modal-section-title" style="grid-column:1/-1">Kaporta durumu (16 panel)</div>
      <div style="grid-column:1/-1">
        <div class="body-panel-grid">${panelRows}</div>
      </div>
    </div>
  `;
}

function collectBodyConditionFromForm() {
  const out = {};
  document.querySelectorAll('[id^="vf-bc-"]').forEach((el) => {
    const panel = el.dataset.panel || el.id.replace('vf-bc-', '');
    const val = (el.value || '').trim();
    if (panel && val) out[panel] = val;
  });
  return Object.keys(out).length > 0 ? out : null;
}

async function submitVehicle() {
  try {
    const id = document.getElementById('vf-id').value;
    const fin = hasPerm('financials.view');
    const body = {
      plate: document.getElementById('vf-plate').value.trim(),
      vin: document.getElementById('vf-vin').value.trim() || null,
      km: document.getElementById('vf-km').value ? parseInt(document.getElementById('vf-km').value, 10) : null,
      purchase_invoice_no: document.getElementById('vf-pinv').value.trim() || null,
      purchased_at: document.getElementById('vf-purchased').value || null,
      notes: document.getElementById('vf-notes').value.trim() || null,
      traffic_insurance_company: document.getElementById('vf-ti-co').value.trim() || null,
      traffic_insurance_policy_no: document.getElementById('vf-ti-pol').value.trim() || null,
      traffic_insurance_starts_on: document.getElementById('vf-ti-from').value || null,
      traffic_insurance_ends_on: document.getElementById('vf-ti-to').value || null,
      casco_company: document.getElementById('vf-ca-co').value.trim() || null,
      casco_policy_no: document.getElementById('vf-ca-pol').value.trim() || null,
      casco_starts_on: document.getElementById('vf-ca-from').value || null,
      casco_ends_on: document.getElementById('vf-ca-to').value || null,
      inspection_valid_until: document.getElementById('vf-insp').value || null,
      motor_vehicle_tax_due_on: document.getElementById('vf-mtv').value || null,
      accident_record: document.getElementById('vf-accident')?.value || null,
      damage_record: document.getElementById('vf-damage')?.value ? parseFloat(document.getElementById('vf-damage').value) : null,
      chassis_status: document.getElementById('vf-chassis')?.value || null,
      engine_status: document.getElementById('vf-engine')?.value || null,
      service_history: document.getElementById('vf-service-history')?.value || null,
      key_count: document.getElementById('vf-keys')?.value ? parseInt(document.getElementById('vf-keys').value, 10) : null,
      last_expertise_at: document.getElementById('vf-exp-at')?.value || null,
      last_expertise_company: document.getElementById('vf-exp-co')?.value.trim() || null,
      last_expertise_report_no: document.getElementById('vf-exp-no')?.value.trim() || null,
      warranty_expires_on: document.getElementById('vf-warr')?.value || null,
      body_condition: collectBodyConditionFromForm(),
    };
    if (fin) {
      const pEl = document.getElementById('vf-pprice');
      body.purchase_price = pEl && pEl.value ? parseFloat(pEl.value) : 0;
    }
    const pendingInput = document.getElementById('vf-photos');
    const pendingCount = pendingInput && pendingInput.files ? pendingInput.files.length : 0;

    setModalBusy(true, 'Kaydediliyor…');
    msgApp('');
    let savedVehicleId = id ? parseInt(id, 10) : null;
    if (id) {
      await api('/v1/vehicles/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      const created = await api('/v1/vehicles', { method: 'POST', body: JSON.stringify(body) });
      savedVehicleId = created && created.id ? created.id : null;
    }

    let uploadedCount = 0;
    if (pendingCount > 0) {
      setModalBusy(true, `Fotoğraflar yükleniyor… %0`);
      uploadedCount = await uploadPendingVehiclePhotos(savedVehicleId, (pct) => {
        setModalBusy(true, `Fotoğraflar yükleniyor… %${pct}`);
      });
    }

    closeModal();
    loadVehicles();
    // Detay ekranındaysa hemen güncel halini göster (yeni fotoğraflar, güncellenmiş alanlar vb.)
    if (window.__currentVehicleId && Number(window.__currentVehicleId) === Number(savedVehicleId)) {
      const active = document.querySelector('.page-section.active');
      if (active && active.id === 'page-vehicle_detail') {
        loadVehicleDetail(savedVehicleId);
      }
    }
    if (uploadedCount > 0) {
      msgApp(`Kaydedildi. ${uploadedCount} fotoğraf yüklendi.`, false);
    } else {
      msgApp('Kaydedildi.', false);
    }
  } catch (e) {
    msgApp(e.message, true);
  } finally {
    setModalBusy(false);
  }
}

/**
 * Gerekirse fotoğrafı istemcide yeniden boyutlandırıp JPEG'e dönüştürür.
 * - HEIC/HEIF dosyalarda tarayıcı decode edemeyeceği için dokunmadan döner (backend kabul eder).
 * - 1.5 MB altı veya ≤2400 px olan dosyalar olduğu gibi bırakılır.
 * - Aksi hâlde en uzun kenar 2400 px'e indirilir ve 0.85 kalitede JPEG üretilir.
 * @param {File} file
 * @param {{ maxDim?: number, quality?: number, sizeLimit?: number }} [opts]
 * @returns {Promise<File>}
 */
async function maybeCompressImage(file, opts) {
  const { maxDim = 2400, quality = 0.85, sizeLimit = 1.5 * 1024 * 1024 } = opts || {};
  if (!file || !file.type) return file;
  if (/heic|heif/i.test(file.type)) return file; // HEIC: tarayıcıda decode edilemez
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  if (file.size <= sizeLimit) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    if (!width || !height) return file;
    const scale = Math.min(1, maxDim / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    if (typeof bitmap.close === 'function') bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) return file;
    // Dosya orijinalinden büyük çıkarsa orijinali kullan.
    if (blob.size >= file.size) return file;
    const base = (file.name || 'photo').replace(/\.[^.]+$/, '');
    return new File([blob], base + '.jpg', { type: 'image/jpeg', lastModified: Date.now() });
  } catch (_) {
    return file;
  }
}

/**
 * Araç fotoğraflarını yükler; XHR kullanarak `upload.progress` ile
 * yüzde bilgisini dışa aktarır. Dönüş: başarıyla yüklenen dosya sayısı.
 * @param {number} vehicleId
 * @param {(pct:number)=>void} [onProgress]
 * @returns {Promise<number>}
 */
async function uploadPendingVehiclePhotos(vehicleId, onProgress) {
  if (!vehicleId) return 0;
  const input = document.getElementById('vf-photos');
  if (!input || !input.files || input.files.length === 0) return 0;

  const rawFiles = Array.from(input.files);
  const progressEl = document.getElementById('vf-upload-progress');
  const barEl = document.getElementById('vf-upload-progress-bar');
  const textEl = document.getElementById('vf-upload-progress-text');
  if (progressEl) progressEl.classList.remove('hidden');
  const updateUi = (pct, note) => {
    if (barEl) barEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    if (textEl) textEl.textContent = note || `%${pct} — ${rawFiles.length} fotoğraf yükleniyor`;
    if (typeof onProgress === 'function') onProgress(pct);
  };
  updateUi(0, `Hazırlanıyor… 0/${rawFiles.length}`);

  // Yüklemeden önce büyük fotoğrafları istemcide yeniden boyutlandır + sıkıştır.
  // Bu adım yükleme süresini ve sunucu yükünü ciddi şekilde azaltır.
  const files = [];
  for (let i = 0; i < rawFiles.length; i++) {
    updateUi(0, `Hazırlanıyor… ${i}/${rawFiles.length}`);
    files.push(await maybeCompressImage(rawFiles[i]));
  }

  const form = new FormData();
  files.forEach((file) => form.append('photos[]', file, file.name));

  const token = localStorage.getItem(LS_TOKEN);
  const tenant = localStorage.getItem(LS_TENANT);
  const uploaded = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/v1/vehicles/' + vehicleId + '/photos');
    xhr.setRequestHeader('Accept', 'application/json');
    if (token) xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    if (tenant) xhr.setRequestHeader('X-Tenant-Id', tenant);
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const pct = Math.round((event.loaded / event.total) * 100);
      updateUi(pct);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        let data = null;
        try { data = xhr.responseText ? JSON.parse(xhr.responseText) : null; } catch (_) { /* yoksay */ }
        const count = Array.isArray(data?.data) ? data.data.length : files.length;
        updateUi(100, `Tamamlandı — ${count}/${files.length} fotoğraf`);
        resolve(count);
      } else {
        let msg = 'Fotoğraf yüklenemedi (HTTP ' + xhr.status + ')';
        try {
          const data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
          if (data) msg = errMsg(data, xhr.status);
        } catch (_) { /* yoksay */ }
        reject(new Error(msg));
      }
    };
    xhr.onerror = () => reject(new Error('Ağ hatası: fotoğraf yüklenemedi.'));
    xhr.onabort = () => reject(new Error('Yükleme iptal edildi.'));
    xhr.send(form);
  });

  if (progressEl) {
    // Başarı anını kısa süre gösterip gizle; kullanıcı geri bildirim alsın.
    setTimeout(() => progressEl.classList.add('hidden'), 600);
  }
  return uploaded;
}

function renderVehiclePhotoThumbs(vehicleId, photos, canManage) {
  if (!photos || photos.length === 0) {
    return '<p class="modal-hint" style="margin:0">Henüz yüklenmiş fotoğraf yok.</p>';
  }
  return photos
    .map(
      (p) => `
        <figure class="photo-thumb">
          <a href="${esc(p.url)}" target="_blank" rel="noopener">
            <img src="${esc(p.url)}" alt="${esc(p.original_name || 'Araç fotoğrafı')}" loading="lazy">
          </a>
          ${canManage && vehicleId
            ? `<button type="button" class="photo-thumb-del" title="Sil" aria-label="Fotoğrafı sil" onclick="deleteVehiclePhoto(${vehicleId}, ${p.id})">×</button>`
            : ''}
        </figure>
      `,
    )
    .join('');
}

function previewVehiclePhotos(event) {
  const target = event && event.target ? event.target : null;
  const root = document.getElementById('vf-photos-preview');
  if (!root) return;
  root.innerHTML = '';
  if (!target || !target.files || target.files.length === 0) return;
  Array.from(target.files).forEach((file) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const wrapper = document.createElement('figure');
      wrapper.className = 'photo-thumb photo-thumb--pending';
      wrapper.innerHTML = `<img src="${ev.target.result}" alt="${esc(file.name)}"><figcaption>${esc(file.name)}</figcaption>`;
      root.appendChild(wrapper);
    };
    reader.readAsDataURL(file);
  });
}

async function deleteVehiclePhoto(vehicleId, photoId) {
  if (!confirm('Bu fotoğrafı silmek istediğinize emin misiniz?')) return;
  try {
    await api('/v1/vehicles/' + vehicleId + '/photos/' + photoId, { method: 'DELETE' });
    const refreshed = await api('/v1/vehicles/' + vehicleId);
    const vehicle = refreshed.vehicle ?? refreshed;
    const existing = document.getElementById('vf-photos-existing');
    if (existing) {
      existing.innerHTML = renderVehiclePhotoThumbs(vehicleId, vehicle.photos || [], hasPerm('vehicles.manage'));
    }
    msgApp('Fotoğraf silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteVehicle(id) {
  if (!confirm('Bu aracı silmek istediğinize emin misiniz?')) return;
  try {
    await api('/v1/vehicles/' + id, { method: 'DELETE' });
    loadVehicles();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Vehicle Sales ——— */
const VEHICLE_SALE_PAYMENT_METHODS = [
  { value: '', label: '—' },
  { value: 'cash', label: 'Nakit' },
  { value: 'bank_transfer', label: 'Havale / EFT' },
  { value: 'credit', label: 'Kredi / Taksit' },
  { value: 'mixed', label: 'Karışık' },
];

function vehicleSalePaymentLabel(value) {
  const match = VEHICLE_SALE_PAYMENT_METHODS.find((m) => m.value === (value || ''));
  return match ? match.label : value || '—';
}

async function loadVehicleSales() {
  const tb = document.getElementById('tb-vehicle-sales');
  if (!tb) return;
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(8);
    const fin = hasPerm('financials.view');
    const canManage = hasPerm('vehicle_sales.manage');
    await renderPagedTable({
      key: 'tb-vehicle-sales',
      tbody: tb,
      path: '/v1/vehicle-sales',
      empty: () => emptyTableRow(8, 'Henüz satış yok', 'Stoktaki bir aracın satışını kaydedin.', canManage ? 'Yeni satış' : null, canManage ? 'openVehicleSaleModal()' : null),
      renderRow: (s) => {
              const plate = esc(s.vehicle?.plate || '—');
              const contact = esc(s.contact?.name || '—');
              const invoice = esc(s.sale_invoice_no || '—');
              const amount = fin && s.sale_price != null ? fmt(Number(s.sale_price)) : '—';
              const soldAt = s.sold_at ? d10(s.sold_at) : '—';
              const payment = esc(vehicleSalePaymentLabel(s.payment_method));
              const account = esc(s.treasury_account?.name || '—');
              const actions = canManage
                ? `<button type="button" class="btn btn-danger btn-sm" onclick="deleteVehicleSale(${s.id})" aria-label="Bu satışı iptal et">İptal</button>`
                : '';
              return `<tr><td><strong>${plate}</strong></td><td>${contact}</td><td>${invoice}</td><td class="num">${amount}</td><td>${soldAt}</td><td>${payment}</td><td>${account}</td><td class="td-actions">${actions}</td></tr>`;
            },
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(8, 'Liste yüklenemedi', e.message, null, null);
  }
}

async function openVehicleSaleModal() {
  if (!hasPerm('financials.view')) {
    msgApp('Satış kaydı için finansal veriler yetkisi gerekir.', true);
    return;
  }
  try {
    const [vehiclePage, contactsPage, treasuryList] = await Promise.all([
      apiAllPages('/v1/vehicles?status=in_stock'),
      apiAllPages('/v1/contacts').catch(() => ({ data: [] })),
      api('/v1/treasury-accounts').catch(() => []),
    ]);
    const vehicles = (vehiclePage.data || []).filter((v) => v.status === 'in_stock');
    const contacts = contactsPage.data || [];
    const treasury = Array.isArray(treasuryList) ? treasuryList : treasuryList.data || [];

    if (vehicles.length === 0) {
      msgApp('Stokta satılabilecek araç yok. Önce bir araç kaydı oluşturun.', true);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const paymentOptions = VEHICLE_SALE_PAYMENT_METHODS
      .map((m) => `<option value="${esc(m.value)}">${esc(m.label)}</option>`)
      .join('');

    document.getElementById('modal-title').textContent = 'Yeni araç satışı';
    document.getElementById('modal-body').innerHTML = `
      <p class="modal-hint">Satışı kaydetmek aracı otomatik olarak stoktan düşer. Kasa/banka seçerseniz aynı tutarda giriş hareketi oluşturulur.</p>
      <div class="modal-form-grid modal-form-grid--2">
        <div style="grid-column:1/-1"><label for="vsf-vehicle">Araç *</label>
          <select id="vsf-vehicle">
            ${vehicles.map((v) => `<option value="${v.id}">${esc(v.plate)}${v.vin ? ' — ' + esc(v.vin) : ''}</option>`).join('')}
          </select></div>
        <div><label for="vsf-price">Satış fiyatı *</label><input type="number" step="0.01" min="0.01" id="vsf-price"></div>
        <div><label for="vsf-sold-at">Satış tarihi *</label><input type="date" id="vsf-sold-at" value="${today}"></div>
        <div><label for="vsf-invoice">Fatura no</label><input id="vsf-invoice"></div>
        <div><label for="vsf-payment">Ödeme yöntemi</label><select id="vsf-payment">${paymentOptions}</select></div>
        <div><label for="vsf-contact">Müşteri (cari)</label>
          <select id="vsf-contact">
            <option value="">—</option>
            ${contacts.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
          </select></div>
        <div><label for="vsf-treasury">Kasa / banka</label>
          <select id="vsf-treasury">
            <option value="">—</option>
            ${treasury.map((a) => `<option value="${a.id}">${esc(a.name)}${a.type ? ' (' + esc(a.type === 'bank' ? 'banka' : 'kasa') + ')' : ''}</option>`).join('')}
          </select></div>
        <div style="grid-column:1/-1"><label for="vsf-notes">Notlar</label><input id="vsf-notes"></div>
      </div>
    `;
    document.getElementById('modal-foot').innerHTML = footSaveCancel('submitVehicleSale()', 'Satışı kaydet');
    setModalWide(true);
    showModal();
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function submitVehicleSale() {
  try {
    const priceEl = document.getElementById('vsf-price');
    const price = priceEl && priceEl.value ? parseFloat(priceEl.value) : NaN;
    if (!Number.isFinite(price) || price <= 0) {
      msgApp('Geçerli bir satış fiyatı girin.', true);
      return;
    }
    const body = {
      vehicle_id: parseInt(document.getElementById('vsf-vehicle').value, 10),
      sale_price: price,
      sold_at: document.getElementById('vsf-sold-at').value,
      sale_invoice_no: document.getElementById('vsf-invoice').value.trim() || null,
      payment_method: document.getElementById('vsf-payment').value || null,
      contact_id: document.getElementById('vsf-contact').value ? parseInt(document.getElementById('vsf-contact').value, 10) : null,
      treasury_account_id: document.getElementById('vsf-treasury').value
        ? parseInt(document.getElementById('vsf-treasury').value, 10)
        : null,
      notes: document.getElementById('vsf-notes').value.trim() || null,
    };
    await api('/v1/vehicle-sales', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadVehicleSales();
    msgApp('Satış kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteVehicleSale(id) {
  if (!confirm('Bu satışı iptal etmek istediğinize emin misiniz? Araç tekrar stoğa alınacak, varsa kasa hareketi geri alınacak.')) return;
  try {
    await api('/v1/vehicle-sales/' + id, { method: 'DELETE' });
    loadVehicleSales();
    msgApp('Satış iptal edildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Contacts ——— */
async function loadContacts() {
  const tb = document.getElementById('tb-contacts');
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(4);
    await renderPagedTable({
      key: 'tb-contacts',
      tbody: tb,
      path: '/v1/contacts',
      empty: () => emptyTableRow(4, 'Cari kaydı yok', 'Müşteri veya tedarikçi ekleyin.', 'Yeni cari', 'openContactModal()'),
      renderRow: (c) => {
              const fin = hasPerm('financials.view');
              const exceeded = fin && c.risk_limit_action === 'block' && c.risk_limit_amount != null && Number(c.balance) > Number(c.risk_limit_amount);
              const balCell = fin && c.balance != null
                ? `${fmt(Number(c.balance))}${exceeded ? ' <span style="display:inline-block;margin-left:6px;padding:2px 7px;border-radius:999px;background:#f87171;color:#1a0b0b;font-size:0.68rem;font-weight:700;letter-spacing:0.02em;vertical-align:middle">LİMİT AŞILDI</span>' : ''}`
                : '—';
              return `<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(contactTypeLabel(c.type))}</td><td class="num">${balCell}</td><td class="td-actions"><button type="button" class="btn btn-ghost btn-sm" onclick="openContactModal(${c.id})" aria-label="Cariyi düzenle">Düzenle</button><button type="button" class="btn btn-ghost btn-sm" onclick="openContactMovementModal(${c.id})" aria-label="Hareket ekle">Hareket</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteContact(${c.id})" aria-label="Cariyi sil">Sil</button></td></tr>`;
            },
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(4, 'Liste yüklenemedi', e.message, null, null);
  }
}

async function openContactModal(id) {
  let c = { type: 'customer' };
  if (id) c = await api('/v1/contacts/' + id);
  const fin = hasPerm('financials.view');
  const riskRow = fin
    ? `<label>Risk limiti tutarı</label><input type="number" step="0.01" id="cf-risk-amt" value="${c.risk_limit_amount ?? ''}">
       <label>Limit aşılırsa</label><select id="cf-risk-action"><option value="warn" ${(c.risk_limit_action ?? 'warn') === 'warn' ? 'selected' : ''}>Sadece uyar</option><option value="block" ${c.risk_limit_action === 'block' ? 'selected' : ''}>Hareketi engelle</option></select>`
    : '';
  document.getElementById('modal-title').textContent = id ? 'Cari düzenle' : 'Yeni cari';
  document.getElementById('modal-body').innerHTML = `
    <input type="hidden" id="cf-id" value="${id || ''}">
    <label>Tip *</label>
    <select id="cf-type"><option value="customer" ${c.type === 'customer' ? 'selected' : ''}>Müşteri</option><option value="supplier" ${c.type === 'supplier' ? 'selected' : ''}>Tedarikçi</option><option value="both" ${c.type === 'both' ? 'selected' : ''}>Her ikisi</option></select>
    <label>Ad *</label><input id="cf-name" value="${esc(c.name)}">
    <label>Telefon</label><input id="cf-phone" value="${esc(c.phone)}">
    <label>E-posta</label><input id="cf-email" value="${esc(c.email)}">
    <label>Vergi no</label><input id="cf-tax" value="${esc(c.tax_id)}">
    ${riskRow}
    <label>Notlar</label><input id="cf-notes" value="${esc(c.notes)}">
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitContact()', 'Kaydet');
  showModal();
}

async function submitContact() {
  try {
    const id = document.getElementById('cf-id').value;
    const body = {
      type: document.getElementById('cf-type').value,
      name: document.getElementById('cf-name').value.trim(),
      phone: document.getElementById('cf-phone').value.trim() || null,
      email: document.getElementById('cf-email').value.trim() || null,
      tax_id: document.getElementById('cf-tax').value.trim() || null,
      notes: document.getElementById('cf-notes').value.trim() || null,
    };
    const riskAmt = document.getElementById('cf-risk-amt');
    if (riskAmt) {
      body.risk_limit_amount = riskAmt.value !== '' ? parseFloat(riskAmt.value) : null;
      body.risk_limit_action = document.getElementById('cf-risk-action').value;
    }
    if (id) await api('/v1/contacts/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/contacts', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadContacts();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteContact(id) {
  if (!confirm('Bu cariyi silmek istediğinize emin misiniz?')) return;
  try {
    await api('/v1/contacts/' + id, { method: 'DELETE' });
    loadContacts();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

function openContactMovementModal(contactId) {
  document.getElementById('modal-title').textContent = 'Cari hareket';
  document.getElementById('modal-body').innerHTML = `
    <p class="modal-hint">Kayıt tipi örnekleri: <code>adjustment</code>, fatura veya iç muhasebe kodunuz. Pozitif tutar alacağı artırır.</p>
    <input type="hidden" id="mf-cid" value="${contactId}">
    <label for="mf-at">İşlem tarihi *</label><input type="datetime-local" id="mf-at" value="">
    <label for="mf-type">Kayıt tipi *</label><input id="mf-type" value="adjustment" placeholder="örn. adjustment">
    <label for="mf-amt">Tutar (+ alacak artar) *</label><input type="number" step="0.01" id="mf-amt" value="">
    <label for="mf-desc">Açıklama</label><input id="mf-desc" value="">
  `;
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  document.getElementById('mf-at').value = now.toISOString().slice(0, 16);
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitContactMovement()', 'Kaydet');
  showModal();
}

async function submitContactMovement() {
  try {
    const cid = document.getElementById('mf-cid').value;
    const body = {
      occurred_at: document.getElementById('mf-at').value,
      entry_type: document.getElementById('mf-type').value.trim(),
      amount: parseFloat(document.getElementById('mf-amt').value),
      description: document.getElementById('mf-desc').value.trim() || null,
    };
    await api('/v1/contacts/' + cid + '/movements', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadContacts();
    msgApp('Hareket kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Treasury ——— */
async function loadTreasury() {
  const tb = document.getElementById('tb-treasury');
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const list = await api('/v1/treasury-accounts');
    const rows = Array.isArray(list) ? list : list.data || [];
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(5, 'Hesap yok', 'Kasa veya banka hesabı oluşturun.', 'Yeni hesap', 'openTreasuryAccountModal()')
        : rows
            .map(
              (a) =>
                `<tr><td><strong>${esc(a.name)}</strong></td><td>${esc(treasuryTypeLabel(a.type))}</td><td class="num">${fmt(Number(a.current_balance))}</td><td>${a.is_active ? 'Aktif' : 'Pasif'}</td><td class="td-actions"><button type="button" class="btn btn-ghost btn-sm" onclick="openTreasuryMovementModal(${a.id})" aria-label="Nakit hareketi">Giriş/Çıkış</button><button type="button" class="btn btn-ghost btn-sm" onclick="openTreasuryEditModal(${a.id})" aria-label="Hesabı düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteTreasuryAccount(${a.id})" aria-label="Hesabı sil">Sil</button></td></tr>`,
            )
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Liste yüklenemedi', e.message, null, null);
  }
}

function openTreasuryAccountModal() {
  document.getElementById('modal-title').textContent = 'Yeni hesap';
  document.getElementById('modal-body').innerHTML = `
    <label>Tip *</label><select id="tf-type"><option value="cash">Kasa</option><option value="bank">Banka</option><option value="credit_card">Kredi Kartı</option><option value="savings">Birikim</option></select>
    <label>Ad *</label><input id="tf-name" value="">
    <label>IBAN</label><input id="tf-iban" value="">
    <label>Banka adı</label><input id="tf-bank" value="">
    <label>Açılış bakiyesi</label><input type="number" step="0.01" id="tf-open" value="0">
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitTreasuryAccount()', 'Kaydet');
  showModal();
}

async function submitTreasuryAccount() {
  try {
    const body = {
      type: document.getElementById('tf-type').value,
      name: document.getElementById('tf-name').value.trim(),
      iban: document.getElementById('tf-iban').value.trim() || null,
      bank_name: document.getElementById('tf-bank').value.trim() || null,
      opening_balance: parseFloat(document.getElementById('tf-open').value) || 0,
    };
    await api('/v1/treasury-accounts', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadTreasury();
    msgApp('Hesap oluşturuldu.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function openTreasuryEditModal(id) {
  const a = await api('/v1/treasury-accounts/' + id);
  document.getElementById('modal-title').textContent = 'Hesap düzenle';
  document.getElementById('modal-body').innerHTML = `
    <input type="hidden" id="te-id" value="${id}">
    <label>Ad *</label><input id="te-name" value="${esc(a.name)}">
    <label>IBAN</label><input id="te-iban" value="${esc(a.iban)}">
    <label>Banka adı</label><input id="te-bank" value="${esc(a.bank_name)}">
    <label><input type="checkbox" id="te-active" ${a.is_active ? 'checked' : ''}> Aktif</label>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitTreasuryEdit()', 'Kaydet');
  showModal();
}

async function submitTreasuryEdit() {
  try {
    const id = document.getElementById('te-id').value;
    const body = {
      name: document.getElementById('te-name').value.trim(),
      iban: document.getElementById('te-iban').value.trim() || null,
      bank_name: document.getElementById('te-bank').value.trim() || null,
      is_active: document.getElementById('te-active').checked,
    };
    await api('/v1/treasury-accounts/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    closeModal();
    loadTreasury();
    msgApp('Güncellendi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteTreasuryAccount(id) {
  if (!confirm('Hesabı ve hareket kayıtlarını silmek istiyor musunuz?')) return;
  try {
    await api('/v1/treasury-accounts/' + id, { method: 'DELETE' });
    loadTreasury();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

function openTreasuryMovementModal(accountId) {
  document.getElementById('modal-title').textContent = 'Nakit giriş / çıkış';
  document.getElementById('modal-body').innerHTML = `
    <input type="hidden" id="tm-aid" value="${accountId}">
    <label>Yön *</label><select id="tm-dir"><option value="in">Giriş</option><option value="out">Çıkış</option></select>
    <label>Tutar *</label><input type="number" step="0.01" id="tm-amt" value="">
    <label>Tarih *</label><input type="datetime-local" id="tm-at" value="">
    <label>Açıklama</label><input id="tm-desc" value="">
  `;
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  document.getElementById('tm-at').value = now.toISOString().slice(0, 16);
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitTreasuryMovement()', 'Kaydet');
  showModal();
}

async function submitTreasuryMovement() {
  try {
    const id = document.getElementById('tm-aid').value;
    const body = {
      direction: document.getElementById('tm-dir').value,
      amount: parseFloat(document.getElementById('tm-amt').value),
      occurred_at: document.getElementById('tm-at').value,
      description: document.getElementById('tm-desc').value.trim() || null,
    };
    await api('/v1/treasury-accounts/' + id + '/movements', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadTreasury();
    msgApp('Hareket kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

function openTreasuryTransferModal() {
  document.getElementById('modal-title').textContent = 'Hesaplar arası transfer';
  document.getElementById('modal-body').innerHTML = `
    <label>Kaynak hesap ID *</label><input type="number" id="tr-from" value="">
    <label>Hedef hesap ID *</label><input type="number" id="tr-to" value="">
    <label>Tutar *</label><input type="number" step="0.01" id="tr-amt" value="">
    <label>Tarih *</label><input type="datetime-local" id="tr-at" value="">
    <label>Not</label><input id="tr-note" value="">
  `;
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  document.getElementById('tr-at').value = now.toISOString().slice(0, 16);
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitTreasuryTransfer()', 'Transfer');
  showModal();
}

async function submitTreasuryTransfer() {
  try {
    const body = {
      from_account_id: parseInt(document.getElementById('tr-from').value, 10),
      to_account_id: parseInt(document.getElementById('tr-to').value, 10),
      amount: parseFloat(document.getElementById('tr-amt').value),
      occurred_at: document.getElementById('tr-at').value,
      note: document.getElementById('tr-note').value.trim() || null,
    };
    await api('/v1/treasury-transfers', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadTreasury();
    msgApp('Transfer tamamlandı.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Expenses & categories ——— */
async function loadExpenseCategories() {
  const tb = document.getElementById('tb-exp-cat');
  try {
    tb.innerHTML = tableLoadingRow(2);
    const rows = await api('/v1/expense-categories');
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(2, 'Kategori yok', 'Masraf grupları oluşturun.', 'Yeni kategori', 'openExpCatModal()')
        : rows
            .map(
              (r) =>
                `<tr><td>${esc(r.name)}</td><td class="td-actions"><button type="button" class="btn btn-ghost btn-sm" onclick="openExpCatModal(${r.id})" aria-label="Kategoriyi düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteExpCat(${r.id})" aria-label="Kategoriyi sil">Sil</button></td></tr>`,
            )
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(2, 'Yüklenemedi', e.message, null, null);
  }
}

async function openExpCatModal(id) {
  let name = '';
  if (id) {
    const cats = await api('/v1/expense-categories');
    const found = cats.find((c) => Number(c.id) === Number(id));
    if (found) name = found.name;
  }
  document.getElementById('modal-title').textContent = id ? 'Kategori düzenle' : 'Yeni kategori';
  document.getElementById('modal-body').innerHTML = `
    <input type="hidden" id="ecf-id" value="${id || ''}">
    <label for="ecf-name">Ad *</label><input id="ecf-name" value="${esc(name)}">
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitExpCat()', 'Kaydet');
  showModal();
}

async function submitExpCat() {
  try {
    const id = document.getElementById('ecf-id').value;
    const body = { name: document.getElementById('ecf-name').value.trim() };
    if (id) await api('/v1/expense-categories/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/expense-categories', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadExpenseCategories();
    msgApp('Kategori kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteExpCat(id) {
  if (!confirm('Kategoriyi silinsin mi?')) return;
  try {
    await api('/v1/expense-categories/' + id, { method: 'DELETE' });
    loadExpenseCategories();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function loadExpenses() {
  const tb = document.getElementById('tb-expenses');
  try {
    tb.innerHTML = tableLoadingRow(5);
    await renderPagedTable({
      key: 'tb-expenses',
      tbody: tb,
      path: '/v1/expenses',
      empty: () => emptyTableRow(5, 'Masraf kaydı yok', 'Gider ekleyerek takip edin.', 'Yeni masraf', 'openExpenseModal()'),
      renderRow: (r) =>
                `<tr><td>${d10(r.occurred_at)}</td><td class="num">${fmt(Number(r.amount))}</td><td>${esc(r.description) || '—'}</td><td>${r.vehicle_id ? 'Araç #' + r.vehicle_id : '—'}</td><td class="td-actions"><button type="button" class="btn btn-ghost btn-sm" onclick="openExpenseModal(${r.id})" aria-label="Masrafı düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteExpense(${r.id})" aria-label="Masrafı sil">Sil</button></td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
  }
}

async function openExpenseModal(id) {
  const cats = await api('/v1/expense-categories');
  const vehPage = await apiAllPages('/v1/vehicles');
  const accs = await api('/v1/treasury-accounts');
  const contacts = await apiAllPages('/v1/contacts');
  const vehs = vehPage.data || [];
  const accList = Array.isArray(accs) ? accs : accs.data || [];
  const conRows = contacts.data || [];

  let e = {};
  if (id) e = await api('/v1/expenses/' + id);

  const catOpts = cats.map((c) => `<option value="${c.id}" ${e.expense_category_id == c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const vehOpts = '<option value="">—</option>' + vehs.map((v) => `<option value="${v.id}" ${e.vehicle_id == v.id ? 'selected' : ''}>${esc(v.plate)}</option>`).join('');
  const accOpts = '<option value="">—</option>' + accList.map((a) => `<option value="${a.id}" ${e.treasury_account_id == a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
  const conOpts = '<option value="">—</option>' + conRows.map((c) => `<option value="${c.id}" ${e.contact_id == c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

  document.getElementById('modal-title').textContent = id ? 'Masraf düzenle' : 'Yeni masraf';
  document.getElementById('modal-body').innerHTML = `
    <p class="modal-hint">Tutar ve tarih zorunludur. Kategori, araç ve kasa bağlantıları isteğe bağlıdır.</p>
    <div class="modal-form-grid modal-form-grid--2">
      <input type="hidden" id="ex-id" value="${id || ''}">
      <div><label for="ex-amt">Tutar *</label><input type="number" step="0.01" id="ex-amt" value="${e.amount ?? ''}"></div>
      <div><label for="ex-at">Tarih *</label><input type="datetime-local" id="ex-at" value="${e.occurred_at ? String(e.occurred_at).slice(0, 16) : ''}"></div>
      <div style="grid-column:1/-1"><label for="ex-desc">Açıklama</label><input id="ex-desc" value="${esc(e.description)}"></div>
      <div><label for="ex-cat">Kategori</label><select id="ex-cat"><option value="">—</option>${catOpts}</select></div>
      <div><label for="ex-veh">Araç</label><select id="ex-veh">${vehOpts}</select></div>
      <div><label for="ex-acc">Kasa/Banka</label><select id="ex-acc">${accOpts}</select></div>
      <div><label for="ex-con">Cari</label><select id="ex-con">${conOpts}</select></div>
    </div>
  `;
  if (!document.getElementById('ex-at').value) {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    document.getElementById('ex-at').value = now.toISOString().slice(0, 16);
  }
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitExpense()', 'Kaydet');
  setModalWide(true);
  showModal();
}

async function submitExpense() {
  try {
    const id = document.getElementById('ex-id').value;
    const body = {
      amount: parseFloat(document.getElementById('ex-amt').value),
      occurred_at: document.getElementById('ex-at').value,
      description: document.getElementById('ex-desc').value.trim() || null,
      expense_category_id: document.getElementById('ex-cat').value ? parseInt(document.getElementById('ex-cat').value, 10) : null,
      vehicle_id: document.getElementById('ex-veh').value ? parseInt(document.getElementById('ex-veh').value, 10) : null,
      treasury_account_id: document.getElementById('ex-acc').value ? parseInt(document.getElementById('ex-acc').value, 10) : null,
      contact_id: document.getElementById('ex-con').value ? parseInt(document.getElementById('ex-con').value, 10) : null,
    };
    if (id) await api('/v1/expenses/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/expenses', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadExpenses();
    loadDashboard();
    msgApp('Masraf kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteExpense(id) {
  if (!confirm('Masraf silinsin mi?')) return;
  try {
    await api('/v1/expenses/' + id, { method: 'DELETE' });
    loadExpenses();
    loadDashboard();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Instruments ——— */
async function loadInstruments() {
  const tb = document.getElementById('tb-instruments');
  document.getElementById('page-instruments')?.querySelector('.toolbar .btn-primary')?.classList.toggle('hidden', !hasPerm('financials.view'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(6);
    await renderPagedTable({
      key: 'tb-instruments',
      tbody: tb,
      path: '/v1/instruments',
      empty: () => emptyTableRow(6, 'Çek/senet kaydı yok', 'Yeni kayıt ekleyin.', 'Yeni kayıt', 'openInstrumentModal()'),
      renderRow: (r) =>
                `<tr><td>${esc(instrumentDirectionLabel(r.direction))}</td><td>${esc(r.party_name)}</td><td class="num">${hasPerm('financials.view') && r.amount != null ? fmt(Number(r.amount)) : '—'}</td><td>${esc(r.due_date)}</td><td>${esc(instrumentStatusLabel(r.status))}</td><td class="td-actions"><button type="button" class="btn btn-ghost btn-sm" onclick="openInstrumentModal(${r.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteInstrument(${r.id})" aria-label="Sil">Sil</button></td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(6, 'Yüklenemedi', e.message, null, null);
  }
}

async function openInstrumentModal(id) {
  if (!id && !hasPerm('financials.view')) {
    msgApp('Yeni çek/senet için finansal yetki gerekir.', true);
    return;
  }
  let r = { direction: 'received', instrument_type: 'check', status: 'pending' };
  let docs = [];
  if (id) {
    r = await api('/v1/instruments/' + id);
    try {
      const dres = await api('/v1/instruments/' + id + '/documents');
      docs = dres.data || [];
    } catch (_) {
      docs = [];
    }
  }
  const fin = hasPerm('financials.view');
  const canManage = hasPerm('instruments.manage');
  const amtRow = fin
    ? `<div><label for="if-amt">Tutar *</label><input type="number" step="0.01" id="if-amt" value="${r.amount ?? ''}"></div>`
    : `<p class="modal-hint" style="grid-column:1/-1">Tutarı yalnızca finansal yetkisi olan kullanıcılar girebilir.</p>`;
  const docsSection = id
    ? `<div style="grid-column:1/-1">
        <div class="modal-section-title">Belgeler</div>
        <div id="if-docs-list">${renderInstrumentDocs(id, docs, canManage)}</div>
        ${canManage
          ? `<label for="if-docs-input" class="file-picker">
              <input type="file" id="if-docs-input" accept=".pdf,image/jpeg,image/png,image/heic,image/heif" multiple onchange="uploadInstrumentDocuments(${id}, this)">
              <span>Belge yükle (PDF/JPG/PNG)</span>
            </label>`
          : ''}
      </div>`
    : '';
  document.getElementById('modal-title').textContent = id ? 'Çek/senet düzenle' : 'Yeni çek/senet';
  document.getElementById('modal-body').innerHTML = `
    <div class="modal-form-grid modal-form-grid--2">
      <input type="hidden" id="if-id" value="${id || ''}">
      <div><label for="if-dir">Yön *</label><select id="if-dir"><option value="received" ${r.direction === 'received' ? 'selected' : ''}>Alınan</option><option value="given" ${r.direction === 'given' ? 'selected' : ''}>Verilen</option></select></div>
      <div><label for="if-type">Tip *</label><select id="if-type"><option value="check" ${r.instrument_type === 'check' ? 'selected' : ''}>Çek</option><option value="promissory_note" ${r.instrument_type === 'promissory_note' ? 'selected' : ''}>Senet</option></select></div>
      <div style="grid-column:1/-1"><label for="if-party">Taraf adı *</label><input id="if-party" value="${esc(r.party_name)}"></div>
      ${amtRow}
      <div><label for="if-due">Vade *</label><input type="date" id="if-due" value="${d10(r.due_date)}"></div>
      <div><label for="if-st">Durum</label><select id="if-st"><option value="pending" ${r.status === 'pending' ? 'selected' : ''}>Bekliyor</option><option value="paid" ${r.status === 'paid' ? 'selected' : ''}>Ödendi</option><option value="bounced" ${r.status === 'bounced' ? 'selected' : ''}>Karşılıksız</option><option value="cancelled" ${r.status === 'cancelled' ? 'selected' : ''}>İptal</option></select></div>
      <div><label for="if-bank">Banka</label><input id="if-bank" value="${esc(r.bank_name)}"></div>
      <div><label for="if-serial">Seri no</label><input id="if-serial" value="${esc(r.serial_number)}"></div>
      <div style="grid-column:1/-1"><label for="if-notes">Not</label><input id="if-notes" value="${esc(r.notes)}"></div>
      ${docsSection}
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitInstrument()', 'Kaydet');
  setModalWide(true);
  showModal();
}

function renderInstrumentDocs(instrumentId, docs, canManage) {
  if (!docs || docs.length === 0) {
    return '<p class="modal-hint" style="margin:0">Henüz belge yüklenmemiş.</p>';
  }
  return `<ul style="list-style:none;padding:0;margin:0 0 var(--space-2);display:flex;flex-direction:column;gap:6px">${docs
    .map(
      (d) => `
        <li style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface-raise)">
          <a href="${esc(d.url)}" target="_blank" rel="noopener" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.original_name || 'Belge')}</a>
          ${canManage ? `<button type="button" class="btn btn-danger btn-sm" onclick="deleteInstrumentDocument(${instrumentId}, ${d.id})" aria-label="Belgeyi sil">Sil</button>` : ''}
        </li>`,
    )
    .join('')}</ul>`;
}

async function uploadInstrumentDocuments(instrumentId, inputEl) {
  const files = Array.from(inputEl.files || []);
  if (files.length === 0) return;
  const fd = new FormData();
  files.forEach((f) => fd.append('documents[]', f));
  try {
    await api('/v1/instruments/' + instrumentId + '/documents', { method: 'POST', body: fd });
    const dres = await api('/v1/instruments/' + instrumentId + '/documents');
    const list = document.getElementById('if-docs-list');
    if (list) list.innerHTML = renderInstrumentDocs(instrumentId, dres.data || [], hasPerm('instruments.manage'));
    inputEl.value = '';
    msgApp('Belge yüklendi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteInstrumentDocument(instrumentId, docId) {
  if (!confirm('Bu belge silinsin mi?')) return;
  try {
    await api('/v1/instruments/' + instrumentId + '/documents/' + docId, { method: 'DELETE' });
    const dres = await api('/v1/instruments/' + instrumentId + '/documents');
    const list = document.getElementById('if-docs-list');
    if (list) list.innerHTML = renderInstrumentDocs(instrumentId, dres.data || [], hasPerm('instruments.manage'));
    msgApp('Belge silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function submitInstrument() {
  try {
    const id = document.getElementById('if-id').value;
    const fin = hasPerm('financials.view');
    const body = {
      direction: document.getElementById('if-dir').value,
      instrument_type: document.getElementById('if-type').value,
      party_name: document.getElementById('if-party').value.trim(),
      due_date: document.getElementById('if-due').value,
      status: document.getElementById('if-st').value,
      bank_name: document.getElementById('if-bank').value.trim() || null,
      serial_number: document.getElementById('if-serial').value.trim() || null,
      notes: document.getElementById('if-notes').value.trim() || null,
    };
    if (fin) {
      const am = document.getElementById('if-amt');
      body.amount = am && am.value ? parseFloat(am.value) : NaN;
    }
    if (id) await api('/v1/instruments/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/instruments', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadInstruments();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteInstrument(id) {
  if (!confirm('Silinsin mi?')) return;
  try {
    await api('/v1/instruments/' + id, { method: 'DELETE' });
    loadInstruments();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Loans ——— */
async function loadLoans() {
  const tb = document.getElementById('tb-loans');
  document.getElementById('page-loans')?.querySelector('.toolbar .btn-primary')?.classList.toggle('hidden', !hasPerm('financials.view'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const fin = hasPerm('financials.view');
    await renderPagedTable({
      key: 'tb-loans',
      tbody: tb,
      path: '/v1/loans',
      empty: () => emptyTableRow(5, 'Kredi kaydı yok', 'Taksit planı oluşturun.', 'Yeni kredi', 'openLoanModal()'),
      renderRow: (r) =>
                `<tr><td><strong>${esc(r.lender_name)}</strong></td><td class="num">${fin && r.principal != null ? fmt(Number(r.principal)) : '—'}</td><td class="num">${fin && r.installment_amount != null ? fmt(Number(r.installment_amount)) : '—'}</td><td>${r.term_count}</td><td class="td-actions"><button type="button" class="btn btn-ghost btn-sm" onclick="openLoanDetailModal(${r.id})" aria-label="Taksitleri göster">Taksitler</button><button type="button" class="btn btn-ghost btn-sm" onclick="openLoanEditModal(${r.id})" aria-label="Krediyi düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteLoan(${r.id})" aria-label="Krediyi sil">Sil</button></td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
  }
}

function openLoanModal() {
  if (!hasPerm('financials.view')) {
    msgApp('Yeni kredi için finansal yetki gerekir.', true);
    return;
  }
  document.getElementById('modal-title').textContent = 'Yeni kredi';
  document.getElementById('modal-body').innerHTML = `
    <div class="modal-form-grid modal-form-grid--2">
      <div style="grid-column:1/-1"><label for="lf-lender">Kurum / veren *</label><input id="lf-lender" value=""></div>
      <div><label for="lf-prin">Anapara *</label><input type="number" step="0.01" id="lf-prin" value=""></div>
      <div><label for="lf-rate">Faiz % (ops.)</label><input type="number" step="0.0001" id="lf-rate" value=""></div>
      <div><label for="lf-start">Başlangıç *</label><input type="date" id="lf-start" value=""></div>
      <div><label for="lf-term">Taksit sayısı *</label><input type="number" id="lf-term" value="12"></div>
      <div><label for="lf-inst">Taksit tutarı *</label><input type="number" step="0.01" id="lf-inst" value=""></div>
      <div style="grid-column:1/-1"><label for="lf-notes">Not</label><input id="lf-notes" value=""></div>
    </div>
  `;
  document.getElementById('lf-start').value = new Date().toISOString().slice(0, 10);
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitLoan()', 'Oluştur');
  setModalWide(true);
  showModal();
}

async function submitLoan() {
  try {
    const body = {
      lender_name: document.getElementById('lf-lender').value.trim(),
      principal: parseFloat(document.getElementById('lf-prin').value),
      interest_rate: document.getElementById('lf-rate').value ? parseFloat(document.getElementById('lf-rate').value) : null,
      start_date: document.getElementById('lf-start').value,
      term_count: parseInt(document.getElementById('lf-term').value, 10),
      installment_amount: parseFloat(document.getElementById('lf-inst').value),
      notes: document.getElementById('lf-notes').value.trim() || null,
    };
    await api('/v1/loans', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadLoans();
    msgApp('Kredi oluşturuldu.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function openLoanEditModal(id) {
  const loan = await api('/v1/loans/' + id);
  document.getElementById('modal-title').textContent = 'Kredi düzenle';
  document.getElementById('modal-body').innerHTML = `
    <p class="modal-hint">Anapara ve taksit planı bu ekrandan değişmez. Gerekirse kaydı silip yeniden oluşturun.</p>
    <input type="hidden" id="le-id" value="${id}">
    <label for="le-lender">Kurum</label><input id="le-lender" value="${esc(loan.lender_name)}">
    <label for="le-rate">Faiz %</label><input type="number" step="0.0001" id="le-rate" value="${loan.interest_rate ?? ''}">
    <label for="le-notes">Not</label><input id="le-notes" value="${esc(loan.notes)}">
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitLoanEdit()', 'Kaydet');
  showModal();
}

async function submitLoanEdit() {
  try {
    const id = document.getElementById('le-id').value;
    const body = {
      lender_name: document.getElementById('le-lender').value.trim(),
      interest_rate: document.getElementById('le-rate').value ? parseFloat(document.getElementById('le-rate').value) : null,
      notes: document.getElementById('le-notes').value.trim() || null,
    };
    await api('/v1/loans/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    closeModal();
    loadLoans();
    msgApp('Güncellendi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function openLoanDetailModal(id) {
  const loan = await api('/v1/loans/' + id);
  const canPay = hasPerm('financials.view');
  const rows = (loan.installments || [])
    .map(
      (i) =>
        `<tr><td>${i.sequence}</td><td>${esc(i.due_date)}</td><td class="num">${i.amount != null ? fmt(Number(i.amount)) : '—'}</td><td class="num">${i.paid_amount != null ? fmt(Number(i.paid_amount)) : '—'}</td><td>${i.paid_at ? esc(String(i.paid_at).slice(0, 10)) : '—'}</td><td>${
          canPay
            ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openPayInstallmentModal(${i.id}, ${Math.max(0, Number(i.amount || 0) - Number(i.paid_amount || 0))})" aria-label="Taksit ödemesi gir">Ödeme</button>`
            : '—'
        }</td></tr>`,
    )
    .join('');
  document.getElementById('modal-title').textContent = 'Taksitler — ' + esc(loan.lender_name);
  document.getElementById('modal-body').innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th scope="col">#</th><th scope="col">Vade</th><th scope="col" class="num">Tutar</th><th scope="col" class="num">Ödenen</th><th scope="col">Ödeme trh.</th><th scope="col"></th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="empty">Taksit yok</td></tr>'}</tbody></table></div>`;
  const foot = document.getElementById('modal-foot');
  foot.classList.add('modal-foot--single');
  foot.innerHTML = `<button type="button" class="btn btn-ghost btn-sm" onclick="closeModal()">Kapat</button>`;
  setModalWide(true);
  showModal();
}

function openPayInstallmentModal(instId, remaining) {
  if (!hasPerm('financials.view')) {
    msgApp('Taksit ödemesi için finansal yetki gerekir.', true);
    return;
  }
  document.getElementById('modal-title').textContent = 'Taksit ödemesi';
  document.getElementById('modal-body').innerHTML = `
    <input type="hidden" id="pi-id" value="${instId}">
    <label>Tutar *</label><input type="number" step="0.01" id="pi-amt" value="${remaining > 0 ? remaining : ''}">
    <label>Ödeme tarihi *</label><input type="datetime-local" id="pi-at" value="">
  `;
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  document.getElementById('pi-at').value = now.toISOString().slice(0, 16);
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitPayInstallment()', 'Kaydet');
  showModal();
}

async function submitPayInstallment() {
  try {
    const id = document.getElementById('pi-id').value;
    const body = {
      amount: parseFloat(document.getElementById('pi-amt').value),
      paid_at: document.getElementById('pi-at').value,
    };
    await api('/v1/loan-installments/' + id + '/pay', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadLoans();
    msgApp('Ödeme kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteLoan(id) {
  if (!confirm('Kredi ve tüm taksitler silinsin mi?')) return;
  try {
    await api('/v1/loans/' + id, { method: 'DELETE' });
    loadLoans();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Employees ——— */
async function loadEmployees() {
  const tb = document.getElementById('tb-employees');
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(4);
    const fin = hasPerm('financials.view');
    await renderPagedTable({
      key: 'tb-employees',
      tbody: tb,
      path: '/v1/employees',
      empty: () => emptyTableRow(4, 'Personel yok', 'Çalışan ekleyin.', 'Yeni personel', 'openEmployeeModal()'),
      renderRow: (r) =>
                `<tr><td><strong>${esc(r.name)}</strong></td><td class="num">${fin && r.salary_amount != null ? fmt(Number(r.salary_amount)) : '—'}</td><td>${r.hire_date ?? '—'}</td><td class="td-actions"><button type="button" class="btn btn-ghost btn-sm" onclick="openEmployeeModal(${r.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-ghost btn-sm" onclick="openEmployeePayrollModal(${r.id})" aria-label="Ödemeler">Bordro</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteEmployee(${r.id})" aria-label="Sil">Sil</button></td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(4, 'Yüklenemedi', e.message, null, null);
  }
}

async function openEmployeeModal(id) {
  let r = { payment_cycle: 1, payment_period: 'month' };
  if (id) r = await api('/v1/employees/' + id);
  const fin = hasPerm('financials.view');
  const salRow = fin
    ? `<div><label for="ef-sal">Maaş</label><input type="number" step="0.01" id="ef-sal" value="${r.salary_amount ?? ''}"></div>
       <div><label for="ef-open">Açılış bakiyesi</label><input type="number" step="0.01" id="ef-open" value="${r.opening_balance ?? 0}"></div>`
    : `<p class="modal-hint" style="grid-column:1/-1">Maaş ve açılış bakiyesi bilgisini yalnızca finansal yetkisi olan kullanıcılar düzenleyebilir.</p>`;
  document.getElementById('modal-title').textContent = id ? 'Personel düzenle' : 'Yeni personel';
  document.getElementById('modal-body').innerHTML = `
    <div class="modal-form-grid modal-form-grid--2">
      <input type="hidden" id="ef-id" value="${id || ''}">
      <div style="grid-column:1/-1"><label for="ef-name">Ad *</label><input id="ef-name" value="${esc(r.name)}"></div>
      <div><label for="ef-phone">Telefon</label><input id="ef-phone" value="${esc(r.phone)}"></div>
      <div><label for="ef-email">E-posta</label><input id="ef-email" value="${esc(r.email)}"></div>
      <div><label for="ef-hire">İşe giriş</label><input type="date" id="ef-hire" value="${d10(r.hire_date)}"></div>
      <div><label for="ef-tc">TC Kimlik No</label><input id="ef-tc" value="${esc(r.tc_no)}"></div>
      <div><label for="ef-title">Ünvan</label><input id="ef-title" value="${esc(r.title)}"></div>
      <div><label for="ef-dept">Departman</label><input id="ef-dept" value="${esc(r.department)}"></div>
      <div><label for="ef-bank">Banka adı</label><input id="ef-bank" value="${esc(r.bank_name)}"></div>
      <div style="grid-column:1/-1"><label for="ef-iban">IBAN</label><input id="ef-iban" value="${esc(r.iban)}"></div>
      <div><label for="ef-cycle">Ödeme periyodu</label><input type="number" min="1" id="ef-cycle" value="${r.payment_cycle ?? 1}"></div>
      <div><label for="ef-period">Periyod birimi</label><select id="ef-period"><option value="week" ${r.payment_period === 'week' ? 'selected' : ''}>Hafta</option><option value="month" ${(r.payment_period ?? 'month') === 'month' ? 'selected' : ''}>Ay</option><option value="year" ${r.payment_period === 'year' ? 'selected' : ''}>Yıl</option></select></div>
      ${salRow}
      <div style="grid-column:1/-1"><label for="ef-notes">Not</label><input id="ef-notes" value="${esc(r.notes)}"></div>
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitEmployee()', 'Kaydet');
  setModalWide(true);
  showModal();
}

async function submitEmployee() {
  try {
    const id = document.getElementById('ef-id').value;
    const fin = hasPerm('financials.view');
    const body = {
      name: document.getElementById('ef-name').value.trim(),
      phone: document.getElementById('ef-phone').value.trim() || null,
      email: document.getElementById('ef-email').value.trim() || null,
      hire_date: document.getElementById('ef-hire').value || null,
      tc_no: document.getElementById('ef-tc').value.trim() || null,
      title: document.getElementById('ef-title').value.trim() || null,
      department: document.getElementById('ef-dept').value.trim() || null,
      bank_name: document.getElementById('ef-bank').value.trim() || null,
      iban: document.getElementById('ef-iban').value.trim() || null,
      payment_cycle: parseInt(document.getElementById('ef-cycle').value, 10) || 1,
      payment_period: document.getElementById('ef-period').value,
      notes: document.getElementById('ef-notes').value.trim() || null,
    };
    if (fin) {
      const s = document.getElementById('ef-sal');
      body.salary_amount = s && s.value ? parseFloat(s.value) : 0;
      const o = document.getElementById('ef-open');
      body.opening_balance = o && o.value ? parseFloat(o.value) : 0;
    }
    if (id) await api('/v1/employees/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/employees', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadEmployees();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteEmployee(id) {
  if (!confirm('Personel silinsin mi?')) return;
  try {
    await api('/v1/employees/' + id, { method: 'DELETE' });
    loadEmployees();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function openEmployeePayrollModal(empId) {
  const emp = await api('/v1/employees/' + empId);
  const fin = hasPerm('financials.view');
  const pays = (emp.payroll_payments || [])
    .map(
      (p) =>
        `<tr><td class="num">${fin && p.amount != null ? fmt(Number(p.amount)) : '—'}</td><td>${esc(p.paid_at)}</td><td>${esc(p.period_label) || '—'}</td><td>${
          fin
            ? `<button type="button" class="btn btn-danger btn-sm" onclick="deletePayroll(${empId}, ${p.id})" aria-label="Ödemeyi sil">Sil</button>`
            : '—'
        }</td></tr>`,
    )
    .join('');
  const addBlock = fin
    ? `<p class="modal-section-title" style="border:none;padding-top:0;margin-top:0">Yeni ödeme</p>
    <input type="hidden" id="pp-eid" value="${empId}">
    <div class="modal-form-grid modal-form-grid--2">
      <div><label for="pp-amt">Tutar *</label><input type="number" step="0.01" id="pp-amt" value=""></div>
      <div><label for="pp-at">Ödeme tarihi *</label><input type="datetime-local" id="pp-at" value=""></div>
      <div><label for="pp-period">Dönem</label><input id="pp-period" value="" placeholder="örn. 2026-01"></div>
      <div style="grid-column:1/-1"><label for="pp-notes">Not</label><input id="pp-notes" value=""></div>
    </div>
    <button type="button" class="btn btn-primary btn-sm" style="margin-top:0.75rem" onclick="submitPayroll()">Ödeme ekle</button>`
    : `<p class="modal-hint">Bordro ödemelerini yalnızca finansal yetkisi olan kullanıcılar ekleyebilir veya silebilir.</p><input type="hidden" id="pp-eid" value="${empId}">`;
  document.getElementById('modal-title').textContent = 'Ödemeler — ' + esc(emp.name);
  document.getElementById('modal-body').innerHTML = `
    ${addBlock}
    <p class="modal-section-title">Geçmiş ödemeler</p>
    <div class="table-wrap"><table class="data"><thead><tr><th scope="col" class="num">Tutar</th><th scope="col">Tarih</th><th scope="col">Dönem</th><th scope="col"></th></tr></thead><tbody>${pays || '<tr><td colspan="4" class="empty">Kayıt yok</td></tr>'}</tbody></table></div>
  `;
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  const ppAt = document.getElementById('pp-at');
  if (ppAt) ppAt.value = now.toISOString().slice(0, 16);
  const foot = document.getElementById('modal-foot');
  foot.classList.add('modal-foot--single');
  foot.innerHTML = `<button type="button" class="btn btn-ghost btn-sm" onclick="closeModal()">Kapat</button>`;
  setModalWide(true);
  showModal();
}

async function submitPayroll() {
  if (!hasPerm('financials.view')) {
    msgApp('Bordro için finansal yetki gerekir.', true);
    return;
  }
  try {
    const empId = document.getElementById('pp-eid').value;
    const body = {
      amount: parseFloat(document.getElementById('pp-amt').value),
      paid_at: document.getElementById('pp-at').value,
      period_label: document.getElementById('pp-period').value.trim() || null,
      notes: document.getElementById('pp-notes').value.trim() || null,
    };
    await api('/v1/employees/' + empId + '/payroll', { method: 'POST', body: JSON.stringify(body) });
    await openEmployeePayrollModal(empId);
    loadEmployees();
    msgApp('Ödeme eklendi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deletePayroll(empId, payId) {
  if (!hasPerm('financials.view')) {
    msgApp('Bu işlem için finansal yetki gerekir.', true);
    return;
  }
  if (!confirm('Bu ödeme kaydı silinsin mi?')) return;
  try {
    await api('/v1/employees/' + empId + '/payroll/' + payId, { method: 'DELETE' });
    openEmployeePayrollModal(empId);
    loadEmployees();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Partners ——— */
async function loadPartners() {
  const tb = document.getElementById('tb-partners');
  const btn = document.getElementById('btn-partner-new');
  if (btn) btn.classList.toggle('hidden', !hasPerm('partners.manage'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(4);
    const fin = hasPerm('financials.view');
    await renderPagedTable({
      key: 'tb-partners',
      tbody: tb,
      path: '/v1/partners',
      empty: () => emptyTableRow(
            4,
            'Ortak kaydı yok',
            hasPerm('partners.manage') ? 'Ortak ekleyerek paydaşları tanımlayın.' : 'Kayıt eklemek için ortak yönetim yetkisi gerekir.',
            hasPerm('partners.manage') ? 'Yeni ortak' : null,
            hasPerm('partners.manage') ? 'openPartnerModal()' : null,
          ),
      renderRow: (r) =>
                `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc([r.phone, r.email].filter(Boolean).join(' · ') || '—')}</td><td class="num">${fin && r.share_percent != null ? esc(String(r.share_percent)) : '—'}</td><td class="td-actions">${
                  hasPerm('partners.manage')
                    ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openPartnerModal(${r.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deletePartner(${r.id})" aria-label="Sil">Sil</button>`
                    : '—'
                }</td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(4, 'Yüklenemedi', e.message, null, null);
  }
}

function openPartnerModal(id) {
  if (!hasPerm('partners.manage')) {
    msgApp('Ortak düzenlemek için yetki gerekir.', true);
    return;
  }
  const fin = hasPerm('financials.view');
  if (id) {
    api('/v1/partners/' + id)
      .then((r) => openPartnerModalRender(id, r, fin))
      .catch((e) => msgApp(e.message, true));
  } else {
    openPartnerModalRender('', {}, fin);
  }
}

function openPartnerModalRender(id, r, fin) {
  const shareRow = fin
    ? `<div><label for="pf-share">Pay %</label><input type="number" step="0.01" id="pf-share" value="${r.share_percent ?? ''}"></div>`
    : `<p class="modal-hint" style="grid-column:1/-1">Pay oranını yalnızca <strong>Finansal veriler</strong> yetkisi olan kullanıcılar görebilir ve düzenleyebilir.</p>`;
  document.getElementById('modal-title').textContent = id ? 'Ortak düzenle' : 'Yeni ortak';
  document.getElementById('modal-body').innerHTML = `
    <div class="modal-form-grid modal-form-grid--2">
      <input type="hidden" id="pf-id" value="${id || ''}">
      <div style="grid-column:1/-1"><label for="pf-name">Ad *</label><input id="pf-name" value="${esc(r.name)}"></div>
      <div><label for="pf-email">E-posta</label><input id="pf-email" type="email" value="${esc(r.email)}"></div>
      <div><label for="pf-phone">Telefon</label><input id="pf-phone" value="${esc(r.phone)}"></div>
      ${shareRow}
      <div style="grid-column:1/-1"><label for="pf-notes">Not</label><input id="pf-notes" value="${esc(r.notes)}"></div>
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitPartner()', 'Kaydet');
  setModalWide(true);
  showModal();
}

async function submitPartner() {
  try {
    const id = document.getElementById('pf-id').value;
    const fin = hasPerm('financials.view');
    const body = {
      name: document.getElementById('pf-name').value.trim(),
      email: document.getElementById('pf-email').value.trim() || null,
      phone: document.getElementById('pf-phone').value.trim() || null,
      notes: document.getElementById('pf-notes').value.trim() || null,
    };
    if (fin) {
      const sh = document.getElementById('pf-share');
      body.share_percent = sh && sh.value !== '' ? parseFloat(sh.value) : null;
    }
    if (id) await api('/v1/partners/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/partners', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadPartners();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deletePartner(id) {
  if (!confirm('Bu ortak kaydı silinsin mi?')) return;
  try {
    await api('/v1/partners/' + id, { method: 'DELETE' });
    loadPartners();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Team / permissions ——— */
async function loadTeamMembers() {
  const tb = document.getElementById('tb-team-members');
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const data = await api('/v1/tenant-members');
    const rows = data.members || [];
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(5, 'Üye yok', 'Bu galeriye bağlı kullanıcı bulunamadı.', null, null)
        : rows
            .map((m) => {
              const roles = rolesLabel(m.roles || []);
              const extra = (m.direct_permissions || [])
                .map((p) => TEAM_PERM_LABELS[p] || p)
                .join('; ');
              const isOwner = (m.roles || []).includes('owner');
              const actions = isOwner
                ? '<span class="muted">Sahip</span>'
                : `<button type="button" class="btn btn-ghost btn-sm" onclick="openTeamMemberModal(${m.id})">Yetkiler</button>`;
              return `<tr><td><strong>${esc(m.name)}</strong></td><td>${esc(m.email)}</td><td>${esc(roles)}</td><td>${esc(extra || '—')}</td><td class="td-actions">${actions}</td></tr>`;
            })
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Liste alınamadı', e.message, null, null);
  }
}

async function openTeamMemberModal(userId) {
  try {
    const data = await api('/v1/tenant-members');
    const m = (data.members || []).find((x) => x.id === userId);
    if (!m) return;
    if ((m.roles || []).includes('owner')) {
      msgApp('Sahip kullanıcıların izinleri rol ile gelir; buradan değiştirilemez.', true);
      return;
    }
    const direct = new Set(m.direct_permissions || []);
    const boxes = TEAM_PERM_TOGGLES.map((p) => {
      const lbl = TEAM_PERM_LABELS[p] || p;
      return `<label class="chk" style="display:block;margin:0.35rem 0"><input type="checkbox" data-perm="${p}" ${direct.has(p) ? 'checked' : ''}> ${esc(lbl)}</label>`;
    }).join('');
    document.getElementById('modal-title').textContent = 'Yetkiler — ' + esc(m.name);
    document.getElementById('modal-body').innerHTML = `<p class="modal-hint">İşaretlediğiniz izinler bu kullanıcıya <strong>doğrudan</strong> atanır (rol izinlerine eklenir).</p><input type="hidden" id="tm-uid" value="${userId}">${boxes}`;
    document.getElementById('modal-foot').innerHTML = footSaveCancel('submitTeamMemberPerms()', 'Kaydet');
    setModalWide(true);
    showModal();
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function submitTeamMemberPerms() {
  try {
    const userId = parseInt(document.getElementById('tm-uid').value, 10);
    const data = await api('/v1/tenant-members');
    const m = (data.members || []).find((x) => x.id === userId);
    if (!m) return;
    const next = new Set(m.direct_permissions || []);
    TEAM_PERM_TOGGLES.forEach((p) => {
      const cb = document.querySelector(`input[type="checkbox"][data-perm="${p}"]`);
      if (!cb) return;
      if (cb.checked) next.add(p);
      else next.delete(p);
    });
    await api('/v1/tenant-members/' + userId, {
      method: 'PATCH',
      body: JSON.stringify({ direct_permissions: Array.from(next) }),
    });
    closeModal();
    loadTeamMembers();
    await refreshPanelPermissions();
    msgApp('Yetkiler güncellendi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Reports ——— */
function syncFinancialReportDefaults() {
  const anchor = document.getElementById('fr-anchor');
  const from = document.getElementById('fr-from');
  const to = document.getElementById('fr-to');
  if (!anchor || !from || !to) return;
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const iso = `${y}-${m}-${d}`;
  if (!anchor.value) anchor.value = iso;
  if (!from.value) {
    from.value = `${y}-${m}-01`;
  }
  const last = new Date(y, now.getMonth() + 1, 0);
  const lm = String(last.getMonth() + 1).padStart(2, '0');
  const ld = String(last.getDate()).padStart(2, '0');
  if (!to.value) {
    to.value = `${last.getFullYear()}-${lm}-${ld}`;
  }
}

function updateFinancialReportFormVisibility() {
  const period = document.getElementById('fr-period')?.value || 'month';
  const custom = period === 'custom';
  document.getElementById('fr-anchor-wrap')?.classList.toggle('hidden', custom);
  document.getElementById('fr-from-wrap')?.classList.toggle('hidden', !custom);
  document.getElementById('fr-to-wrap')?.classList.toggle('hidden', !custom);
}

function onFinancialReportPeriodChange() {
  updateFinancialReportFormVisibility();
}

function updateFinancialReportExportButtons() {
  const pdfBtn = document.getElementById('fr-btn-pdf');
  if (pdfBtn) pdfBtn.classList.toggle('hidden', !hasPerm('reports.export'));
}

function financialReportQueryString() {
  const period = document.getElementById('fr-period')?.value || 'month';
  const limit = parseInt(document.getElementById('fr-limit')?.value || '100', 10);
  let q = '?period=' + encodeURIComponent(period) + '&limit=' + encodeURIComponent(String(Math.min(500, Math.max(1, limit))));
  if (period === 'custom') {
    const f = document.getElementById('fr-from')?.value;
    const t = document.getElementById('fr-to')?.value;
    if (f) q += '&from=' + encodeURIComponent(f);
    if (t) q += '&to=' + encodeURIComponent(t);
  } else {
    const a = document.getElementById('fr-anchor')?.value;
    if (a) q += '&anchor=' + encodeURIComponent(a);
  }
  return q;
}

function frDirLabel(dir) {
  if (dir === 'in') return 'Giriş';
  if (dir === 'out') return 'Çıkış';
  return dir || '—';
}

async function loadFinancialReport() {
  const sumEl = document.getElementById('fr-summary');
  const tbM = document.getElementById('fr-tb-movements');
  const tbE = document.getElementById('fr-tb-expenses');
  if (!sumEl || !tbM || !tbE) return;
  if (!hasPerm('financials.view') || (!hasPerm('reports.view') && !hasPerm('reports.export'))) {
    sumEl.innerHTML =
      '<p class="empty">Bu raporu görmek için <strong>financials.view</strong> ve <strong>reports.view</strong> (veya export) yetkileri gerekir.</p>';
    tbM.innerHTML = emptyTableRow(5, '—', '', null, null);
    tbE.innerHTML = emptyTableRow(5, '—', '', null, null);
    return;
  }
  updateFinancialReportExportButtons();
  try {
    msgApp('');
    sumEl.innerHTML = '<p class="empty">Yükleniyor…</p>';
    tbM.innerHTML = tableLoadingRow(5);
    tbE.innerHTML = tableLoadingRow(5);
    const d = await api('/v1/reports/financial-period' + financialReportQueryString());
    const t = d.treasury || {};
    const vs = d.vehicle_sales || {};
    const ex = d.expenses || {};
    const pl = d.profit_loss || {};
    const range = d.range || {};
    sumEl.innerHTML = `<div class="dash-kpi-row" style="margin:0">
      <div class="dash-kpi card"><span class="dash-kpi-label">${esc(d.period_label || '')} · ${esc(range.from || '')} — ${esc(range.to || '')}</span><span class="dash-kpi-value" style="font-size:0.95rem">Dönem</span></div>
      <div class="dash-kpi card"><span class="dash-kpi-label">Kasa girişi</span><span class="dash-kpi-value">₺${fmt(Number(t.cash_in))}</span></div>
      <div class="dash-kpi card"><span class="dash-kpi-label">Kasa çıkışı</span><span class="dash-kpi-value">₺${fmt(Number(t.cash_out))}</span></div>
      <div class="dash-kpi card"><span class="dash-kpi-label">Kasa net</span><span class="dash-kpi-value">₺${fmt(Number(t.net_cash_movement))}</span></div>
      <div class="dash-kpi card"><span class="dash-kpi-label">Araç kârı (tahmini)</span><span class="dash-kpi-value">₺${fmt(Number(vs.profit_from_sales))}</span></div>
      <div class="dash-kpi card"><span class="dash-kpi-label">Masraf</span><span class="dash-kpi-value">₺${fmt(Number(ex.total))}</span></div>
      <div class="dash-kpi card${Number(pl.net_operating_estimate) >= 0 ? ' dash-kpi--pos' : ' dash-kpi--neg'}"><span class="dash-kpi-label">Net (kâr − masraf)</span><span class="dash-kpi-value">₺${fmt(Number(pl.net_operating_estimate))}</span></div>
    </div>
    <p class="muted" style="margin-top:0.75rem;font-size:0.9rem">Kasa hareketi: ${fmtInt(Number(t.movement_count || 0))} kayıt (ekranda ${fmtInt(Number(t.movement_lines_shown || 0))}). Masraf: ${fmtInt(Number(ex.line_count || 0))} kayıt (ekranda ${fmtInt(Number(ex.lines_shown || 0))}).</p>`;

    const moves = d.treasury_movements || [];
    tbM.innerHTML =
      moves.length === 0
        ? emptyTableRow(5, 'Hareket yok', 'Bu dönemde kasa kaydı bulunamadı.', null, null)
        : moves
            .map(
              (x) =>
                `<tr><td>${esc(String(x.occurred_at || '').replace('T', ' ').slice(0, 16))}</td><td>${esc(x.account_name || '—')}</td><td>${esc(frDirLabel(x.direction))}</td><td class="num">${fmt(Number(x.amount))}</td><td>${esc(x.description || '—')}</td></tr>`,
            )
            .join('');

    const exRows = d.expense_lines || [];
    tbE.innerHTML =
      exRows.length === 0
        ? emptyTableRow(5, 'Masraf yok', 'Bu dönemde masraf kaydı yok.', null, null)
        : exRows
            .map(
              (x) =>
                `<tr><td>${esc(String(x.occurred_at || '').replace('T', ' ').slice(0, 16))}</td><td>${esc(x.category_name || '—')}</td><td>${esc(x.vehicle_plate || '—')}</td><td class="num">${fmt(Number(x.amount))}</td><td>${esc(x.description || '—')}</td></tr>`,
            )
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    sumEl.innerHTML = '<p class="empty">Rapor yüklenemedi.</p>';
    tbM.innerHTML = emptyTableRow(5, 'Hata', e.message, null, null);
    tbE.innerHTML = emptyTableRow(5, 'Hata', e.message, null, null);
  }
}

async function downloadFinancialPeriodPdf() {
  if (!hasPerm('reports.export') || !hasPerm('financials.view')) {
    msgApp('PDF için reports.export ve financials.view gerekir.', true);
    return;
  }
  const token = localStorage.getItem(LS_TOKEN);
  const tenant = localStorage.getItem(LS_TENANT);
  let q = financialReportQueryString();
  q = /[?&]limit=/.test(q) ? q.replace(/limit=\d+/, 'limit=200') : q + (q.includes('?') ? '&' : '?') + 'limit=200';
  try {
    msgApp('');
    const res = await fetch('/api/v1/reports/financial-period.pdf' + q, {
      headers: { Authorization: 'Bearer ' + token, 'X-Tenant-Id': tenant, Accept: '*/*' },
    });
    if (!res.ok) throw new Error('İndirme başarısız (' + res.status + ')');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'finans-ozet.pdf';
    a.click();
    URL.revokeObjectURL(url);
    msgApp('PDF indirildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function downloadReport(kind) {
  const token = localStorage.getItem(LS_TOKEN);
  const tenant = localStorage.getItem(LS_TENANT);
  const path = kind === 'pdf' ? '/v1/reports/monthly-profit.pdf' : '/v1/reports/monthly-profit.xlsx';
  try {
    msgApp('');
    const res = await fetch('/api' + path, {
      headers: { Authorization: 'Bearer ' + token, 'X-Tenant-Id': tenant, Accept: '*/*' },
    });
    if (!res.ok) throw new Error('İndirme başarısız (' + res.status + ')');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = kind === 'pdf' ? 'kar-zarar.pdf' : 'kar-zarar.xlsx';
    a.click();
    URL.revokeObjectURL(url);
    msgApp('Dosya indirildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ===================== Gün Sonu ===================== */

function dcFormatISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dcFormatTime(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  } catch (_) {
    return '—';
  }
}

function dcAmountCell(value) {
  if (value === null || value === undefined) return '<span class="muted">—</span>';
  const n = Number(value);
  if (Number.isNaN(n)) return '<span class="muted">—</span>';
  return fmt(n) + ' ₺';
}

function initDailyClose() {
  const input = document.getElementById('dc-date');
  if (!input) return;
  if (!input.value) {
    input.value = dcFormatISODate(new Date());
  }
  loadDailyClose();
}

function dayCloseToday() {
  const input = document.getElementById('dc-date');
  if (!input) return;
  input.value = dcFormatISODate(new Date());
  loadDailyClose();
}

function dayCloseShiftDay(delta) {
  const input = document.getElementById('dc-date');
  if (!input) return;
  const base = input.value ? new Date(input.value + 'T00:00:00') : new Date();
  if (Number.isNaN(base.getTime())) return;
  base.setDate(base.getDate() + delta);
  input.value = dcFormatISODate(base);
  loadDailyClose();
}

function renderDailyCloseSummary(data) {
  const el = document.getElementById('dc-summary');
  if (!el) return;
  const t = data.totals || {};
  const fin = !!data.financials_visible;
  const kpi = (cls, label, value) => `
    <div class="dc-kpi ${cls}">
      <span class="dc-kpi-label">${esc(label)}</span>
      <span class="dc-kpi-value">${value}</span>
    </div>`;
  const moneyOrDash = (n) => (fin && n !== null && n !== undefined ? fmt(Number(n)) + ' ₺' : '—');
  const net = Number(t.net_cash || 0);
  const netCls = fin ? (net > 0 ? 'dc-kpi--net dc-net-pos' : net < 0 ? 'dc-kpi--net dc-net-neg' : 'dc-kpi--net') : 'dc-kpi--net';
  el.innerHTML = [
    kpi('dc-kpi--in', 'Satış toplamı', moneyOrDash(t.sale_total)),
    kpi('dc-kpi--out', 'Alım toplamı', moneyOrDash(t.purchase_total)),
    kpi('dc-kpi--out', 'Masraf toplamı', moneyOrDash(t.expense_total)),
    kpi('dc-kpi--in', 'Kasa girişi', moneyOrDash(t.cash_in)),
    kpi('dc-kpi--out', 'Kasa çıkışı', moneyOrDash(t.cash_out)),
    kpi(netCls, 'Net kasa', moneyOrDash(t.net_cash)),
  ].join('');
}

function renderDailyCloseSales(rows) {
  const tb = document.getElementById('dc-tb-sales');
  const countEl = document.getElementById('dc-count-sales');
  if (!tb) return;
  if (countEl) countEl.textContent = rows.length ? `(${rows.length})` : '';
  if (!rows.length) {
    tb.innerHTML = emptyTableRow(6, 'Satış yok', 'Bu günde satış kaydı bulunamadı.', null, null);
    return;
  }
  tb.innerHTML = rows
    .map(
      (r) => `
        <tr>
          <td>${esc(dcFormatTime(r.sold_at))}</td>
          <td><strong>${esc(r.plate || '—')}</strong></td>
          <td>${esc(r.contact_name || '—')}</td>
          <td>${esc(r.payment_method || '—')}</td>
          <td>${esc(r.treasury_account_name || '—')}</td>
          <td class="num">${dcAmountCell(r.amount)}</td>
        </tr>`,
    )
    .join('');
}

function renderDailyClosePurchases(rows) {
  const tb = document.getElementById('dc-tb-purchases');
  const countEl = document.getElementById('dc-count-purchases');
  if (!tb) return;
  if (countEl) countEl.textContent = rows.length ? `(${rows.length})` : '';
  if (!rows.length) {
    tb.innerHTML = emptyTableRow(5, 'Alım yok', 'Bu günde araç alımı yapılmadı.', null, null);
    return;
  }
  tb.innerHTML = rows
    .map(
      (r) => `
        <tr>
          <td>${esc(dcFormatTime(r.purchased_at))}</td>
          <td><strong>${esc(r.plate || '—')}</strong></td>
          <td>${esc(r.invoice_no || '—')}</td>
          <td>${esc(r.notes || '—')}</td>
          <td class="num">${dcAmountCell(r.amount)}</td>
        </tr>`,
    )
    .join('');
}

function renderDailyCloseExpenses(rows) {
  const tb = document.getElementById('dc-tb-expenses');
  const countEl = document.getElementById('dc-count-expenses');
  if (!tb) return;
  if (countEl) countEl.textContent = rows.length ? `(${rows.length})` : '';
  if (!rows.length) {
    tb.innerHTML = emptyTableRow(6, 'Masraf yok', 'Bu günde masraf kaydı yok.', null, null);
    return;
  }
  tb.innerHTML = rows
    .map(
      (r) => `
        <tr>
          <td>${esc(dcFormatTime(r.occurred_at))}</td>
          <td>${esc(r.category_name || '—')}</td>
          <td>${esc(r.vehicle_plate || '—')}</td>
          <td>${esc(r.description || '—')}</td>
          <td>${esc(r.treasury_account_name || '—')}</td>
          <td class="num">${dcAmountCell(r.amount)}</td>
        </tr>`,
    )
    .join('');
}

function renderDailyCloseMovements(rows) {
  const tb = document.getElementById('dc-tb-movements');
  const countEl = document.getElementById('dc-count-movements');
  if (!tb) return;
  if (countEl) countEl.textContent = rows.length ? `(${rows.length})` : '';
  if (!rows.length) {
    tb.innerHTML = emptyTableRow(5, 'Hareket yok', 'Bu günde kasa/banka hareketi yok.', null, null);
    return;
  }
  tb.innerHTML = rows
    .map((r) => {
      const dirLabel = r.direction === 'in' ? 'Giriş' : 'Çıkış';
      const dirCls = r.direction === 'in' ? 'dc-badge--in' : 'dc-badge--out';
      return `
        <tr>
          <td>${esc(dcFormatTime(r.occurred_at))}</td>
          <td>${esc(r.account_name || '—')}</td>
          <td><span class="dc-badge ${dirCls}">${dirLabel}</span></td>
          <td>${esc(r.description || '—')}</td>
          <td class="num">${dcAmountCell(r.amount)}</td>
        </tr>`;
    })
    .join('');
}

async function loadDailyClose() {
  const input = document.getElementById('dc-date');
  if (!input) return;
  const date = input.value || dcFormatISODate(new Date());
  const tbSales = document.getElementById('dc-tb-sales');
  const tbPurchases = document.getElementById('dc-tb-purchases');
  const tbExpenses = document.getElementById('dc-tb-expenses');
  const tbMoves = document.getElementById('dc-tb-movements');
  if (tbSales) tbSales.innerHTML = tableLoadingRow(6);
  if (tbPurchases) tbPurchases.innerHTML = tableLoadingRow(5);
  if (tbExpenses) tbExpenses.innerHTML = tableLoadingRow(6);
  if (tbMoves) tbMoves.innerHTML = tableLoadingRow(5);
  try {
    msgApp('');
    const data = await api('/v1/daily-close?date=' + encodeURIComponent(date));
    renderDailyCloseSummary(data);
    renderDailyCloseSales(data.sales || []);
    renderDailyClosePurchases(data.purchases || []);
    renderDailyCloseExpenses(data.expenses || []);
    renderDailyCloseMovements(data.movements || []);
  } catch (e) {
    msgApp(e.message, true);
    if (tbSales) tbSales.innerHTML = emptyTableRow(6, 'Yüklenemedi', e.message, null, null);
    if (tbPurchases) tbPurchases.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
    if (tbExpenses) tbExpenses.innerHTML = emptyTableRow(6, 'Yüklenemedi', e.message, null, null);
    if (tbMoves) tbMoves.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
  }
}

(function init() {
  const token = localStorage.getItem(LS_TOKEN);
  if (!token) return;
  api('/v1/me', { method: 'GET' })
    .then(async (data) => {
      await showAppShell(data.user, data.tenants);
    })
    .catch(() => {
      localStorage.removeItem(LS_TOKEN);
      localStorage.removeItem(LS_TENANT);
    });
})();

// ===== Photo Lightbox =====
window.__lightboxPhotos = [];
window.__lightboxIndex = 0;

function openLightbox(index) {
  const photos = Array.isArray(window.__lightboxPhotos) ? window.__lightboxPhotos : [];
  if (!photos.length) return;
  window.__lightboxIndex = Math.max(0, Math.min(index | 0, photos.length - 1));
  const box = document.getElementById('lightbox');
  if (!box) return;
  renderLightbox();
  box.classList.add('is-open');
  box.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', lightboxOnKey);
}

function closeLightbox() {
  const box = document.getElementById('lightbox');
  if (!box) return;
  box.classList.remove('is-open');
  box.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  document.removeEventListener('keydown', lightboxOnKey);
}

function lightboxPrev() {
  const photos = window.__lightboxPhotos || [];
  if (!photos.length) return;
  window.__lightboxIndex = (window.__lightboxIndex - 1 + photos.length) % photos.length;
  renderLightbox();
}

function lightboxNext() {
  const photos = window.__lightboxPhotos || [];
  if (!photos.length) return;
  window.__lightboxIndex = (window.__lightboxIndex + 1) % photos.length;
  renderLightbox();
}

function renderLightbox() {
  const photos = window.__lightboxPhotos || [];
  const i = window.__lightboxIndex | 0;
  const cur = photos[i];
  if (!cur) return;
  const img = document.getElementById('lightbox-img');
  const name = document.getElementById('lightbox-name');
  const counter = document.getElementById('lightbox-counter');
  const prev = document.getElementById('lightbox-prev');
  const next = document.getElementById('lightbox-next');
  if (img) { img.src = cur.url; img.alt = cur.name || ''; }
  if (name) name.textContent = cur.name || '';
  if (counter) counter.textContent = `${i + 1} / ${photos.length}`;
  const multi = photos.length > 1;
  if (prev) prev.style.display = multi ? '' : 'none';
  if (next) next.style.display = multi ? '' : 'none';
}

function lightboxOnKey(e) {
  if (e.key === 'Escape') { closeLightbox(); }
  else if (e.key === 'ArrowLeft') { lightboxPrev(); }
  else if (e.key === 'ArrowRight') { lightboxNext(); }
}

// ===== Vehicle public share =====
async function openVehicleShareModal(vehicleId) {
  let share = null;
  try {
    const res = await api(`/v1/vehicles/${vehicleId}/share`, { method: 'GET' });
    share = res || null;
  } catch (e) {
    msgApp(e.message || 'Paylaşım bilgisi alınamadı.', true);
    return;
  }
  renderVehicleShareModal(vehicleId, share);
  showModal();
}

function renderVehicleShareModal(vehicleId, share) {
  const canManage = hasPerm('vehicles.manage');
  const enabled = !!(share && share.enabled);
  const url = share && share.url ? String(share.url) : '';
  const enabledAt = enabled && share.enabled_at ? fmtDateTime(share.enabled_at) : '';

  const iconCopy = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  const iconOpen = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
  const iconRefresh = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`;
  const iconLink = `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
  const iconShareNew = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;

  document.getElementById('modal-title').textContent = 'Aracı paylaş';

  document.getElementById('modal-body').innerHTML = `
    <p class="modal-hint">Bu bağlantıyı paylaştığınız kişiler giriş yapmadan aracın <strong>plaka, belge tarihleri ve fotoğraflarını</strong> görebilir. Alış fiyatı, giderler ve satış/müşteri bilgileri paylaşılmaz.</p>
    ${enabled ? `
      <div class="share-status-row">
        <span class="share-pill share-pill--active"><span class="share-pill-dot"></span>Aktif paylaşım</span>
        ${enabledAt ? `<span class="share-pill-meta">Oluşturulma: ${esc(enabledAt)}</span>` : ''}
      </div>
      <div class="share-url-card">
        <span class="share-url-label">Bağlantı</span>
        <code id="share-url" class="share-url-text" title="${esc(url)}">${esc(url)}</code>
      </div>
      <div class="share-actions-grid">
        <button type="button" class="btn btn-primary share-action-btn" id="share-copy-btn" onclick="copyShareUrl()">
          ${iconCopy}<span>Bağlantıyı kopyala</span>
        </button>
        <a class="btn btn-outline share-action-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">
          ${iconOpen}<span>Yeni sekmede aç</span>
        </a>
      </div>
      ${canManage ? `
        <div class="share-manage-row">
          <button type="button" class="btn btn-outline btn-sm share-manage-btn" onclick="rotateVehicleShare(${vehicleId})">
            ${iconRefresh}<span>Bağlantıyı yenile</span>
          </button>
          <button type="button" class="btn btn-danger btn-sm share-manage-btn" onclick="disableVehicleShare(${vehicleId})">
            Paylaşımı kapat
          </button>
        </div>
      ` : ''}
    ` : `
      <div class="share-empty-state">
        <div class="share-empty-icon">${iconLink}</div>
        <p class="share-empty-title">Henüz paylaşım bağlantısı yok</p>
        <p class="share-empty-lead">Paylaşımı açtığınızda benzersiz, tahmin edilemeyen bir bağlantı oluşturulur. Bu bağlantıya sahip olan herkes aracın vitrin sayfasını görüntüleyebilir.</p>
        ${canManage ? `
          <button type="button" class="btn btn-primary share-empty-cta" onclick="enableVehicleShare(${vehicleId})">
            ${iconShareNew}<span>Paylaşımı aç</span>
          </button>
        ` : `<p class="share-empty-lead" style="color: var(--danger); margin: 0;">Paylaşımı açmak için <strong>vehicles.manage</strong> yetkisi gerekir.</p>`}
      </div>
    `}
  `;

  const foot = document.getElementById('modal-foot');
  foot.classList.add('modal-foot--single');
  foot.innerHTML = `<button type="button" class="btn btn-outline" onclick="closeModal()">Kapat</button>`;
}

async function enableVehicleShare(vehicleId) {
  try {
    const res = await api(`/v1/vehicles/${vehicleId}/share`, { method: 'POST' });
    renderVehicleShareModal(vehicleId, res);
    msgApp('Paylaşım bağlantısı oluşturuldu.', false);
    if (window.__currentVehicleId === vehicleId) {
      await loadVehicleDetail(vehicleId);
    }
  } catch (e) {
    msgApp(e.message || 'Paylaşım açılamadı.', true);
  }
}

async function rotateVehicleShare(vehicleId) {
  if (!confirm('Yeni bir bağlantı oluşturulacak. Eski bağlantı çalışmayacak. Devam edilsin mi?')) return;
  try {
    const res = await api(`/v1/vehicles/${vehicleId}/share?rotate=1`, { method: 'POST' });
    renderVehicleShareModal(vehicleId, res);
    msgApp('Bağlantı yenilendi.', false);
  } catch (e) {
    msgApp(e.message || 'Bağlantı yenilenemedi.', true);
  }
}

async function disableVehicleShare(vehicleId) {
  if (!confirm('Paylaşım bağlantısı iptal edilsin mi? Link artık çalışmayacak.')) return;
  try {
    const res = await api(`/v1/vehicles/${vehicleId}/share`, { method: 'DELETE' });
    renderVehicleShareModal(vehicleId, res);
    msgApp('Paylaşım kapatıldı.', false);
    if (window.__currentVehicleId === vehicleId) {
      await loadVehicleDetail(vehicleId);
    }
  } catch (e) {
    msgApp(e.message || 'Paylaşım kapatılamadı.', true);
  }
}

async function copyShareUrl() {
  const el = document.getElementById('share-url');
  const btn = document.getElementById('share-copy-btn');
  if (!el) return;
  const value = (el.textContent || el.value || '').trim();
  if (!value) return;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
    } else {
      const tmp = document.createElement('textarea');
      tmp.value = value;
      tmp.setAttribute('readonly', '');
      tmp.style.position = 'fixed';
      tmp.style.top = '-1000px';
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      document.body.removeChild(tmp);
    }
    if (btn) {
      btn.classList.add('share-action-btn--copied');
      const originalHtml = btn.innerHTML;
      btn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
        <span>Kopyalandı</span>
      `;
      btn.disabled = true;
      setTimeout(() => {
        btn.innerHTML = originalHtml;
        btn.disabled = false;
        btn.classList.remove('share-action-btn--copied');
      }, 1600);
    }
  } catch (_) {
    msgApp('Kopyalanamadı. Bağlantıyı elle seçip kopyalayın.', true);
  }
}

// ===== Araç durumu (hasar/boya) & bakım =====
const VEHICLE_CONDITION_LABELS = {
  accident_record: {
    none: 'Kaza kaydı yok', minor: 'Hafif hasar', major: 'Ağır hasar', unknown: 'Bilinmiyor',
  },
  chassis_status: {
    original: 'Orijinal', replaced: 'Değişmiş', damaged: 'Hasarlı', unknown: 'Bilinmiyor',
  },
  engine_status: {
    original: 'Orijinal', overhaul: 'Revize', replaced: 'Değişmiş', unknown: 'Bilinmiyor',
  },
  service_history: {
    authorized: 'Yetkili servis', mixed: 'Karma', specialist: 'Özel servis', unknown: 'Bilinmiyor',
  },
};

const VEHICLE_MAINTENANCE_TYPES = {
  periodic: 'Periyodik bakım',
  oil_change: 'Yağ değişimi',
  brake: 'Fren bakımı',
  timing_belt: 'Triger seti',
  clutch: 'Debriyaj',
  tire: 'Lastik',
  battery: 'Akü',
  ac_service: 'Klima bakımı',
  body_paint: 'Kaporta/boya',
  electrical: 'Elektrik',
  general_checkup: 'Genel kontrol',
  other: 'Diğer',
};

const VEHICLE_SERVICE_TYPES = {
  authorized: 'Yetkili servis',
  specialist: 'Özel servis',
  owner: 'Kendi imkanlarıyla',
  other: 'Diğer',
};

function renderVehicleConditionSection(vehicle) {
  const v = vehicle || {};
  const bc = (v.body_condition && typeof v.body_condition === 'object') ? v.body_condition : {};
  const painted = Number(v.painted_parts_count ?? 0);
  const changed = Number(v.changed_parts_count ?? 0);
  const damageRec = v.damage_record != null ? fmtMoneyOrDash(v.damage_record) : '—';
  const panels = BODY_PANELS.map(([key, label]) => {
    const state = bc[key];
    if (!state) {
      return `<div class="body-panel-row"><span class="bp-name">${esc(label)}</span><span class="bp-chip bp-chip--original">Orijinal</span></div>`;
    }
    const cls = `bp-chip bp-chip--${esc(state)}`;
    const stateLabel = BODY_STATE_LABEL[state] || state;
    return `<div class="body-panel-row"><span class="bp-name">${esc(label)}</span><span class="${cls}">${esc(stateLabel)}</span></div>`;
  }).join('');

  const statToneByPainted = painted === 0 ? 'condition-stat--ok' : (painted <= 3 ? 'condition-stat--warn' : 'condition-stat--danger');
  const statToneByChanged = changed === 0 ? 'condition-stat--ok' : 'condition-stat--danger';
  const accidentTone = v.accident_record === 'none' ? 'condition-stat--ok' : (v.accident_record === 'minor' ? 'condition-stat--warn' : (v.accident_record === 'major' ? 'condition-stat--danger' : ''));

  return `
    <div class="condition-summary-grid">
      <div class="condition-stat ${statToneByPainted}"><span class="cs-label">Boyalı parça</span><span class="cs-value">${painted}</span></div>
      <div class="condition-stat ${statToneByChanged}"><span class="cs-label">Değişen parça</span><span class="cs-value">${changed}</span></div>
      <div class="condition-stat ${accidentTone}"><span class="cs-label">Kaza kaydı</span><span class="cs-value">${esc(VEHICLE_CONDITION_LABELS.accident_record[v.accident_record] || '—')}</span></div>
      <div class="condition-stat"><span class="cs-label">Tramer / hasar</span><span class="cs-value">${damageRec}</span></div>
      <div class="condition-stat"><span class="cs-label">Şasi</span><span class="cs-value">${esc(VEHICLE_CONDITION_LABELS.chassis_status[v.chassis_status] || '—')}</span></div>
      <div class="condition-stat"><span class="cs-label">Motor</span><span class="cs-value">${esc(VEHICLE_CONDITION_LABELS.engine_status[v.engine_status] || '—')}</span></div>
      <div class="condition-stat"><span class="cs-label">Servis geçmişi</span><span class="cs-value">${esc(VEHICLE_CONDITION_LABELS.service_history[v.service_history] || '—')}</span></div>
      <div class="condition-stat"><span class="cs-label">Anahtar sayısı</span><span class="cs-value">${v.key_count != null ? Number(v.key_count) : '—'}</span></div>
      <div class="condition-stat"><span class="cs-label">Son ekspertiz</span><span class="cs-value">${fmtDate(v.last_expertise_at)}</span></div>
      <div class="condition-stat"><span class="cs-label">Garanti bitiş</span><span class="cs-value">${fmtDate(v.warranty_expires_on)}</span></div>
    </div>
    ${(v.last_expertise_company || v.last_expertise_report_no)
      ? `<p class="vdetail-value--muted" style="margin:0 0 var(--space-3)">Ekspertiz: <strong>${esc(v.last_expertise_company || '—')}</strong> ${v.last_expertise_report_no ? `· Rapor no: <strong>${esc(v.last_expertise_report_no)}</strong>` : ''}</p>`
      : ''}
    <div class="body-panel-grid">${panels}</div>
  `;
}

function renderVehicleMaintenanceList(vehicleId, records, fin, canManage) {
  if (!records || records.length === 0) {
    return '<p class="vdetail-value--muted" style="margin:0">Bu araç için bakım kaydı yok.</p>';
  }
  return `<div class="maintenance-list">${records.map((m) => {
    const mtype = VEHICLE_MAINTENANCE_TYPES[m.maintenance_type] || m.maintenance_type || '—';
    const stype = VEHICLE_SERVICE_TYPES[m.service_type] || '';
    const kmText = m.km != null ? `${fmtInt(Number(m.km))} km` : '';
    const costText = fin && m.cost != null ? fmtMoneyOrDash(m.cost) : '';
    const nextText = m.next_service_due_at
      ? `Sonraki bakım: ${fmtDate(m.next_service_due_at)}${m.next_service_due_km ? ` / ${fmtInt(Number(m.next_service_due_km))} km` : ''}`
      : (m.next_service_due_km ? `Sonraki bakım: ${fmtInt(Number(m.next_service_due_km))} km` : '');
    return `
      <article class="maintenance-card">
        <div class="mc-head">
          <span class="mc-date">${fmtDate(m.performed_at)}</span>
          <span class="mc-type">${esc(mtype)}</span>
          ${kmText ? `<span class="vdetail-value--muted">${kmText}</span>` : ''}
          <span class="mc-service">${esc(m.service_name || '—')}${stype ? ` · ${esc(stype)}` : ''}</span>
        </div>
        <div class="mc-cost">${costText}</div>
        ${m.description ? `<div class="mc-desc">${esc(m.description)}</div>` : ''}
        ${(m.invoice_no || m.treasury_account) ? `
          <div class="mc-meta">
            ${m.invoice_no ? `<span>Fatura no: <strong>${esc(m.invoice_no)}</strong></span>` : ''}
            ${m.treasury_account ? `<span>Kasa: <strong>${esc(m.treasury_account.name)}</strong></span>` : ''}
          </div>` : ''}
        ${nextText ? `<div class="mc-meta"><span class="mc-next">${esc(nextText)}</span></div>` : ''}
        ${canManage ? `<div class="mc-actions" style="grid-column:1/-1; justify-content:flex-end;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="openVehicleMaintenanceModal(${vehicleId}, ${m.id})">Düzenle</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteVehicleMaintenance(${vehicleId}, ${m.id})">Sil</button>
        </div>` : ''}
      </article>
    `;
  }).join('')}</div>`;
}

async function openVehicleMaintenanceModal(vehicleId, id) {
  let m = {};
  const fin = hasPerm('financials.view');
  if (id) {
    try {
      const res = await api('/v1/vehicles/' + vehicleId + '/maintenance');
      const found = Array.isArray(res.data) ? res.data.find((x) => Number(x.id) === Number(id)) : null;
      m = found || {};
    } catch (_) { m = {}; }
  }
  let treasuryOptions = '<option value="">—</option>';
  if (fin) {
    try {
      const ta = await api('/v1/treasury-accounts');
      const list = Array.isArray(ta.data) ? ta.data : (Array.isArray(ta) ? ta : []);
      treasuryOptions += list.map((t) =>
        `<option value="${t.id}"${m.treasury_account_id === t.id ? ' selected' : ''}>${esc(t.name)}</option>`
      ).join('');
    } catch (_) { /* ignore */ }
  }
  const typeOpts = Object.entries(VEHICLE_MAINTENANCE_TYPES).map(([val, label]) =>
    `<option value="${val}"${(m.maintenance_type || 'periodic') === val ? ' selected' : ''}>${label}</option>`
  ).join('');
  const serviceTypeOpts = Object.entries(VEHICLE_SERVICE_TYPES).map(([val, label]) =>
    `<option value="${val}"${(m.service_type || 'specialist') === val ? ' selected' : ''}>${label}</option>`
  ).join('');
  const today = new Date().toISOString().slice(0, 10);

  document.getElementById('modal-title').textContent = id ? 'Bakım kaydı düzenle' : 'Yeni bakım kaydı';
  document.getElementById('modal-body').innerHTML = `
    <input type="hidden" id="mf-vid" value="${vehicleId}">
    <input type="hidden" id="mf-id" value="${id || ''}">
    <div class="modal-form-grid modal-form-grid--2">
      <div><label for="mf-date">Tarih *</label><input type="date" id="mf-date" value="${d10(m.performed_at) || today}"></div>
      <div><label for="mf-km">KM</label><input type="number" id="mf-km" value="${m.km ?? ''}"></div>
      <div><label for="mf-service">Servis adı *</label><input id="mf-service" value="${esc(m.service_name)}" placeholder="Örn. Hyundai Doğuş Oto"></div>
      <div><label for="mf-stype">Servis türü</label><select id="mf-stype">${serviceTypeOpts}</select></div>
      <div><label for="mf-mtype">Bakım türü</label><select id="mf-mtype">${typeOpts}</select></div>
      <div><label for="mf-inv">Fatura no</label><input id="mf-inv" value="${esc(m.invoice_no)}"></div>
      ${fin ? `<div><label for="mf-cost">Maliyet (₺)</label><input type="number" step="0.01" id="mf-cost" value="${m.cost ?? ''}"></div>` : `<div><label>Maliyet</label><input disabled placeholder="Finansal yetki gerekli"></div>`}
      ${fin ? `<div><label for="mf-ta">Kasa/Banka</label><select id="mf-ta">${treasuryOptions}</select></div>` : ''}
      <div><label for="mf-next-date">Sonraki bakım tarihi</label><input type="date" id="mf-next-date" value="${d10(m.next_service_due_at)}"></div>
      <div><label for="mf-next-km">Sonraki bakım KM</label><input type="number" id="mf-next-km" value="${m.next_service_due_km ?? ''}"></div>
      <div style="grid-column:1/-1"><label for="mf-desc">Yapılan işlemler</label><textarea id="mf-desc" rows="3" style="width:100%; padding:.55rem .7rem; border:1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); color: var(--text); font: inherit;">${esc(m.description ?? '')}</textarea></div>
      <div style="grid-column:1/-1"><label for="mf-notes">Notlar</label><input id="mf-notes" value="${esc(m.notes)}"></div>
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitVehicleMaintenance()', 'Kaydet');
  setModalWide(true);
  showModal();
}

async function submitVehicleMaintenance() {
  try {
    const vehicleId = document.getElementById('mf-vid').value;
    const id = document.getElementById('mf-id').value;
    const fin = hasPerm('financials.view');
    const body = {
      performed_at: document.getElementById('mf-date').value || null,
      km: document.getElementById('mf-km').value ? parseInt(document.getElementById('mf-km').value, 10) : null,
      service_name: document.getElementById('mf-service').value.trim(),
      service_type: document.getElementById('mf-stype').value || null,
      maintenance_type: document.getElementById('mf-mtype').value || null,
      description: document.getElementById('mf-desc').value.trim() || null,
      invoice_no: document.getElementById('mf-inv').value.trim() || null,
      next_service_due_at: document.getElementById('mf-next-date').value || null,
      next_service_due_km: document.getElementById('mf-next-km').value ? parseInt(document.getElementById('mf-next-km').value, 10) : null,
      notes: document.getElementById('mf-notes').value.trim() || null,
    };
    if (fin) {
      const cEl = document.getElementById('mf-cost');
      body.cost = cEl && cEl.value !== '' ? parseFloat(cEl.value) : null;
      const taEl = document.getElementById('mf-ta');
      body.treasury_account_id = taEl && taEl.value ? parseInt(taEl.value, 10) : null;
    }
    if (!body.performed_at || !body.service_name) {
      msgApp('Tarih ve servis adı zorunludur.', true);
      return;
    }
    setModalBusy(true);
    if (id) {
      await api(`/v1/vehicles/${vehicleId}/maintenance/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      await api(`/v1/vehicles/${vehicleId}/maintenance`, { method: 'POST', body: JSON.stringify(body) });
    }
    closeModal();
    msgApp('Bakım kaydı kaydedildi.', false);
    loadVehicleDetail(vehicleId);
  } catch (e) {
    msgApp(e.message, true);
  } finally {
    setModalBusy(false);
  }
}

async function deleteVehicleMaintenance(vehicleId, id) {
  if (!confirm('Bu bakım kaydını silmek istediğinize emin misiniz?')) return;
  try {
    await api(`/v1/vehicles/${vehicleId}/maintenance/${id}`, { method: 'DELETE' });
    msgApp('Bakım kaydı silindi.', false);
    loadVehicleDetail(vehicleId);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Dijital Cüzdan ——— */
async function loadDigitalWallets() {
  const tb = document.getElementById('tb-digital-wallets');
  const btn = document.getElementById('btn-wallet-new');
  if (btn) btn.classList.toggle('hidden', !hasPerm('treasury.manage'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(3);
    const res = await api('/v1/digital-wallets');
    const rows = res.data || [];
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(3, 'Cüzdan yok', 'Müşterilerinizle paylaşabileceğiniz banka/IBAN bilgilerini ekleyin.', hasPerm('treasury.manage') ? 'Cüzdan ekle' : null, hasPerm('treasury.manage') ? 'openDigitalWalletModal()' : null)
        : rows
            .map(
              (w) =>
                `<tr><td><strong>${esc(w.title)}</strong></td><td>${esc([w.bank_name, w.iban].filter(Boolean).join(' · ') || '—')}</td><td class="td-actions">${
                  hasPerm('treasury.manage')
                    ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openDigitalWalletModal(${w.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteDigitalWallet(${w.id})" aria-label="Sil">Sil</button>`
                    : '—'
                }</td></tr>`,
            )
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(3, 'Yüklenemedi', e.message, null, null);
  }
}

async function openDigitalWalletModal(id) {
  let r = {};
  if (id) r = await api('/v1/digital-wallets/' + id);
  document.getElementById('modal-title').textContent = id ? 'Cüzdanı düzenle' : 'Cüzdan ekle';
  document.getElementById('modal-body').innerHTML = `
    <input type="hidden" id="dw-id" value="${id || ''}">
    <label>Başlık *</label><input id="dw-title" value="${esc(r.title)}">
    <label>Banka</label><input id="dw-bank" value="${esc(r.bank_name)}">
    <label>Hesap sahibi</label><input id="dw-holder" value="${esc(r.account_holder)}">
    <label>IBAN</label><input id="dw-iban" value="${esc(r.iban)}">
    <label>Açıklama</label><input id="dw-desc" value="${esc(r.description)}">
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitDigitalWallet()', 'Kaydet');
  showModal();
}

async function submitDigitalWallet() {
  try {
    const id = document.getElementById('dw-id').value;
    const body = {
      title: document.getElementById('dw-title').value.trim(),
      bank_name: document.getElementById('dw-bank').value.trim() || null,
      account_holder: document.getElementById('dw-holder').value.trim() || null,
      iban: document.getElementById('dw-iban').value.trim() || null,
      description: document.getElementById('dw-desc').value.trim() || null,
    };
    if (id) await api('/v1/digital-wallets/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/digital-wallets', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadDigitalWallets();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteDigitalWallet(id) {
  if (!confirm('Bu cüzdan silinsin mi?')) return;
  try {
    await api('/v1/digital-wallets/' + id, { method: 'DELETE' });
    loadDigitalWallets();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Demirbaşlar ——— */
async function loadFixedAssets() {
  const tb = document.getElementById('tb-fixed-assets');
  const btn = document.getElementById('btn-asset-new');
  if (btn) btn.classList.toggle('hidden', !hasPerm('fixed_assets.manage'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const fin = hasPerm('financials.view');
    await renderPagedTable({
      key: 'tb-fixed-assets',
      tbody: tb,
      path: '/v1/fixed-assets',
      empty: () => emptyTableRow(5, 'Demirbaş yok', 'Sabit kıymet ekleyin.', hasPerm('fixed_assets.manage') ? 'Demirbaş ekle' : null, hasPerm('fixed_assets.manage') ? 'openFixedAssetModal()' : null),
      renderRow: (a) =>
                `<tr><td><strong>${esc(a.name)}</strong></td><td>${esc(a.category || '—')}</td><td class="num">${fin && a.purchase_price != null ? fmt(Number(a.purchase_price)) : '—'}</td><td class="num">${fin && a.current_value != null ? fmt(Number(a.current_value)) : '—'}</td><td class="td-actions">${
                  hasPerm('fixed_assets.manage')
                    ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openFixedAssetModal(${a.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteFixedAsset(${a.id})" aria-label="Sil">Sil</button>`
                    : '—'
                }</td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
  }
}

async function openFixedAssetModal(id) {
  let r = {};
  if (id) r = await api('/v1/fixed-assets/' + id);
  const fin = hasPerm('financials.view');
  const finRows = fin
    ? `<div><label for="fa-purchase">Alış fiyatı</label><input type="number" step="0.01" id="fa-purchase" value="${r.purchase_price ?? ''}"></div>
       <div><label for="fa-value">Güncel değer</label><input type="number" step="0.01" id="fa-value" value="${r.current_value ?? ''}"></div>`
    : `<p class="modal-hint" style="grid-column:1/-1">Fiyat bilgilerini yalnızca finansal yetkisi olan kullanıcılar görebilir/düzenleyebilir.</p>`;
  document.getElementById('modal-title').textContent = id ? 'Demirbaşı düzenle' : 'Demirbaş ekle';
  document.getElementById('modal-body').innerHTML = `
    <div class="modal-form-grid modal-form-grid--2">
      <input type="hidden" id="fa-id" value="${id || ''}">
      <div style="grid-column:1/-1"><label for="fa-name">Ad *</label><input id="fa-name" value="${esc(r.name)}"></div>
      <div><label for="fa-cat">Kategori</label><input id="fa-cat" value="${esc(r.category)}"></div>
      <div><label for="fa-date">Alış tarihi</label><input type="date" id="fa-date" value="${d10(r.purchase_date)}"></div>
      ${finRows}
      <div><label for="fa-life">Kullanım ömrü (yıl)</label><input type="number" min="1" id="fa-life" value="${r.useful_life_years ?? ''}"></div>
      <div style="grid-column:1/-1"><label for="fa-desc">Açıklama</label><input id="fa-desc" value="${esc(r.description)}"></div>
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitFixedAsset()', 'Kaydet');
  setModalWide(true);
  showModal();
}

async function submitFixedAsset() {
  try {
    const id = document.getElementById('fa-id').value;
    const fin = hasPerm('financials.view');
    const body = {
      name: document.getElementById('fa-name').value.trim(),
      category: document.getElementById('fa-cat').value.trim() || null,
      purchase_date: document.getElementById('fa-date').value || null,
      useful_life_years: document.getElementById('fa-life').value ? parseInt(document.getElementById('fa-life').value, 10) : null,
      description: document.getElementById('fa-desc').value.trim() || null,
    };
    if (fin) {
      const pp = document.getElementById('fa-purchase');
      const cv = document.getElementById('fa-value');
      body.purchase_price = pp && pp.value !== '' ? parseFloat(pp.value) : null;
      body.current_value = cv && cv.value !== '' ? parseFloat(cv.value) : null;
    }
    if (id) await api('/v1/fixed-assets/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/fixed-assets', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadFixedAssets();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteFixedAsset(id) {
  if (!confirm('Bu demirbaş silinsin mi?')) return;
  try {
    await api('/v1/fixed-assets/' + id, { method: 'DELETE' });
    loadFixedAssets();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Ürün Yönetimi ——— */
async function loadProducts() {
  const tb = document.getElementById('tb-products');
  const btn = document.getElementById('btn-product-new');
  if (btn) btn.classList.toggle('hidden', !hasPerm('products.manage'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const fin = hasPerm('financials.view');
    await renderPagedTable({
      key: 'tb-products',
      tbody: tb,
      path: '/v1/products',
      empty: () => emptyTableRow(5, 'Ürün yok', 'Yedek parça/aksesuar gibi araç dışı ürünlerinizi ekleyin.', hasPerm('products.manage') ? 'Ürün ekle' : null, hasPerm('products.manage') ? 'openProductModal()' : null),
      renderRow: (p) =>
                `<tr><td><strong>${esc(p.name)}</strong></td><td>${esc([p.sku, p.category].filter(Boolean).join(' · ') || '—')}</td><td class="num">${p.stock_quantity ?? 0} ${esc(p.unit || 'adet')}</td><td class="num">${fin && p.sale_price != null ? fmt(Number(p.sale_price)) : '—'}</td><td class="td-actions">${
                  hasPerm('products.manage')
                    ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openProductModal(${p.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteProduct(${p.id})" aria-label="Sil">Sil</button>`
                    : '—'
                }</td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
  }
}

async function openProductModal(id) {
  let r = { unit: 'adet' };
  if (id) r = await api('/v1/products/' + id);
  const fin = hasPerm('financials.view');
  const finRows = fin
    ? `<div><label for="pr-purchase">Alış fiyatı</label><input type="number" step="0.01" id="pr-purchase" value="${r.purchase_price ?? ''}"></div>
       <div><label for="pr-sale">Satış fiyatı</label><input type="number" step="0.01" id="pr-sale" value="${r.sale_price ?? ''}"></div>`
    : `<p class="modal-hint" style="grid-column:1/-1">Fiyat bilgilerini yalnızca finansal yetkisi olan kullanıcılar görebilir/düzenleyebilir.</p>`;
  const stockRow = id
    ? `<div style="grid-column:1/-1">
        <p class="modal-hint" style="margin:0 0 6px">Mevcut stok: <strong>${r.stock_quantity ?? 0} ${esc(r.unit || 'adet')}</strong></p>
        <div style="display:flex;gap:8px;align-items:flex-end">
          <div><label for="pr-adjust-qty">Miktar</label><input type="number" step="0.01" min="0.01" id="pr-adjust-qty" value=""></div>
          <button type="button" class="btn btn-secondary btn-sm" onclick="adjustProductStockWeb(${id}, 'in')">Stok girişi</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="adjustProductStockWeb(${id}, 'out')">Stok çıkışı</button>
        </div>
      </div>`
    : `<div><label for="pr-stock">Başlangıç stok miktarı</label><input type="number" step="0.01" id="pr-stock" value="0"></div>`;
  document.getElementById('modal-title').textContent = id ? 'Ürünü düzenle' : 'Ürün ekle';
  document.getElementById('modal-body').innerHTML = `
    <div class="modal-form-grid modal-form-grid--2">
      <input type="hidden" id="pr-id" value="${id || ''}">
      <div style="grid-column:1/-1"><label for="pr-name">Ürün adı *</label><input id="pr-name" value="${esc(r.name)}"></div>
      <div><label for="pr-sku">SKU / Stok kodu</label><input id="pr-sku" value="${esc(r.sku)}"></div>
      <div><label for="pr-unit">Birim</label><input id="pr-unit" value="${esc(r.unit || 'adet')}"></div>
      <div><label for="pr-cat">Kategori</label><input id="pr-cat" value="${esc(r.category)}"></div>
      <div><label for="pr-brand">Marka</label><input id="pr-brand" value="${esc(r.brand)}"></div>
      ${finRows}
      ${stockRow}
      <div style="grid-column:1/-1"><label for="pr-desc">Açıklama</label><input id="pr-desc" value="${esc(r.description)}"></div>
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitProduct()', 'Kaydet');
  setModalWide(true);
  showModal();
}

async function submitProduct() {
  try {
    const id = document.getElementById('pr-id').value;
    const fin = hasPerm('financials.view');
    const body = {
      name: document.getElementById('pr-name').value.trim(),
      sku: document.getElementById('pr-sku').value.trim() || null,
      unit: document.getElementById('pr-unit').value.trim() || 'adet',
      category: document.getElementById('pr-cat').value.trim() || null,
      brand: document.getElementById('pr-brand').value.trim() || null,
      description: document.getElementById('pr-desc').value.trim() || null,
    };
    if (!id) {
      const st = document.getElementById('pr-stock');
      body.stock_quantity = st && st.value ? parseFloat(st.value) : 0;
    }
    if (fin) {
      const pp = document.getElementById('pr-purchase');
      const sp = document.getElementById('pr-sale');
      body.purchase_price = pp && pp.value !== '' ? parseFloat(pp.value) : null;
      body.sale_price = sp && sp.value !== '' ? parseFloat(sp.value) : null;
    }
    if (id) await api('/v1/products/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/products', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadProducts();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function adjustProductStockWeb(id, direction) {
  const qtyEl = document.getElementById('pr-adjust-qty');
  const qty = parseFloat(qtyEl ? qtyEl.value : '');
  if (!qty || qty <= 0) {
    msgApp('Pozitif bir miktar giriniz.', true);
    return;
  }
  try {
    await api('/v1/products/' + id + '/adjust-stock', { method: 'POST', body: JSON.stringify({ direction, quantity: qty }) });
    closeModal();
    loadProducts();
    msgApp('Stok güncellendi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteProduct(id) {
  if (!confirm('Bu ürün silinsin mi?')) return;
  try {
    await api('/v1/products/' + id, { method: 'DELETE' });
    loadProducts();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Bütçe Planlama ——— */
let budgetCategoriesCache = [];
async function loadBudgets() {
  const tb = document.getElementById('tb-budgets');
  const btn = document.getElementById('btn-budget-new');
  if (btn) btn.classList.toggle('hidden', !hasPerm('treasury.manage'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const [res, cats] = await Promise.all([
      api('/v1/budgets'),
      api('/v1/expense-categories').catch(() => ({ data: [] })),
    ]);
    budgetCategoriesCache = cats.data || cats || [];
    const rows = res.data || [];
    const fin = hasPerm('financials.view');
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(5, 'Bütçe yok', 'Kategori bazlı bütçe planı ekleyin.', hasPerm('treasury.manage') ? 'Bütçe ekle' : null, hasPerm('treasury.manage') ? 'openBudgetModal()' : null)
        : rows
            .map(
              (b) =>
                `<tr><td><strong>${esc(b.name)}</strong></td><td>${b.type === 'income' ? 'Gelir' : 'Gider'}${b.category ? ' · ' + esc(b.category.name) : ''}</td><td class="num">${fin && b.amount != null ? fmt(Number(b.amount)) : '—'}</td><td class="num">${fin && b.spent != null ? fmt(Number(b.spent)) : '—'}</td><td class="td-actions">${
                  hasPerm('treasury.manage')
                    ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openBudgetModal(${b.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteBudget(${b.id})" aria-label="Sil">Sil</button>`
                    : '—'
                }</td></tr>`,
            )
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
  }
}

async function openBudgetModal(id) {
  let r = { type: 'expense' };
  if (id) {
    const res = await api('/v1/budgets');
    r = (res.data || []).find((b) => b.id === id) || r;
  }
  const fin = hasPerm('financials.view');
  const today = new Date().toISOString().slice(0, 10);
  const catOptions = budgetCategoriesCache
    .map((c) => `<option value="${c.id}" ${r.expense_category_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`)
    .join('');
  const amtRow = fin
    ? `<div><label for="bg-amount">Tutar *</label><input type="number" step="0.01" id="bg-amount" value="${r.amount ?? ''}"></div>`
    : `<p class="modal-hint" style="grid-column:1/-1">Tutarı yalnızca finansal yetkisi olan kullanıcılar girebilir.</p>`;
  document.getElementById('modal-title').textContent = id ? 'Bütçeyi düzenle' : 'Bütçe ekle';
  document.getElementById('modal-body').innerHTML = `
    <div class="modal-form-grid modal-form-grid--2">
      <input type="hidden" id="bg-id" value="${id || ''}">
      <div style="grid-column:1/-1"><label for="bg-name">Ad *</label><input id="bg-name" value="${esc(r.name)}"></div>
      <div><label for="bg-type">Tip *</label><select id="bg-type" ${id ? 'disabled' : ''}><option value="expense" ${r.type === 'expense' ? 'selected' : ''}>Gider</option><option value="income" ${r.type === 'income' ? 'selected' : ''}>Gelir</option></select></div>
      <div><label for="bg-cat">Gider kategorisi</label><select id="bg-cat"><option value="">Yok</option>${catOptions}</select></div>
      ${amtRow}
      <div><label for="bg-start">Başlangıç tarihi *</label><input type="date" id="bg-start" value="${d10(r.start_date) || today}"></div>
      <div><label for="bg-end">Bitiş tarihi</label><input type="date" id="bg-end" value="${d10(r.end_date)}"></div>
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitBudget()', 'Kaydet');
  setModalWide(true);
  showModal();
}

async function submitBudget() {
  try {
    const id = document.getElementById('bg-id').value;
    const fin = hasPerm('financials.view');
    const body = {
      name: document.getElementById('bg-name').value.trim(),
      type: document.getElementById('bg-type').value,
      expense_category_id: document.getElementById('bg-cat').value || null,
      start_date: document.getElementById('bg-start').value,
      end_date: document.getElementById('bg-end').value || null,
    };
    if (fin) {
      body.amount = parseFloat(document.getElementById('bg-amount').value) || 0;
    }
    if (id) await api('/v1/budgets/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/budgets', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadBudgets();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteBudget(id) {
  if (!confirm('Bu bütçe silinsin mi?')) return;
  try {
    await api('/v1/budgets/' + id, { method: 'DELETE' });
    loadBudgets();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Teklif Yönetimi ——— */
let quoteContactsCache = [];
let quoteItemsState = [];

async function loadQuotes() {
  const tb = document.getElementById('tb-quotes');
  const btn = document.getElementById('btn-quote-new');
  if (btn) btn.classList.toggle('hidden', !hasPerm('quotes.manage'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const fin = hasPerm('financials.view');
    const statusLabel = { draft: 'Taslak', sent: 'Gönderildi', accepted: 'Kabul edildi', rejected: 'Reddedildi' };
    await renderPagedTable({
      key: 'tb-quotes',
      tbody: tb,
      path: '/v1/quotes',
      empty: () => emptyTableRow(5, 'Teklif yok', 'Fiyat teklifi oluşturun.', hasPerm('quotes.manage') ? 'Teklif oluştur' : null, hasPerm('quotes.manage') ? 'openQuoteModal()' : null),
      renderRow: (q) =>
                `<tr><td><strong>${esc(q.title)}</strong></td><td>${esc(q.contact ? q.contact.name : '—')}</td><td>${esc(statusLabel[q.status] || q.status)}</td><td class="num">${fin && q.total != null ? fmt(Number(q.total)) : '—'}</td><td class="td-actions">${
                  hasPerm('quotes.manage')
                    ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openQuoteModal(${q.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteQuote(${q.id})" aria-label="Sil">Sil</button>`
                    : '—'
                }</td></tr>`,
    });
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
  }
}

async function openQuoteModal(id) {
  let r = { title: '', status: 'draft', contact_id: null, notes: '', items: [{ description: '', quantity: 1, unit: 'adet', unit_price: 0 }] };
  try {
    const cres = await apiAllPages('/v1/contacts');
    quoteContactsCache = cres.data || [];
  } catch (_) {
    quoteContactsCache = [];
  }
  if (id) {
    r = await api('/v1/quotes/' + id);
    if (!r.items || r.items.length === 0) r.items = [{ description: '', quantity: 1, unit: 'adet', unit_price: 0 }];
  }
  quoteItemsState = r.items.map((i) => ({ description: i.description, quantity: i.quantity, unit: i.unit || 'adet', unit_price: i.unit_price ?? 0 }));
  document.getElementById('modal-title').textContent = id ? 'Teklifi düzenle' : 'Yeni teklif';
  document.getElementById('modal-body').innerHTML = renderQuoteForm(id, r);
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitQuote(' + (id || 'null') + ')', 'Kaydet');
  setModalWide(true);
  showModal();
}

function renderQuoteForm(id, r) {
  const fin = hasPerm('financials.view');
  const contactOptions = quoteContactsCache
    .map((c) => `<option value="${c.id}" ${r.contact_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`)
    .join('');
  const statusOptions = ['draft', 'sent', 'accepted', 'rejected']
    .map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${{ draft: 'Taslak', sent: 'Gönderildi', accepted: 'Kabul edildi', rejected: 'Reddedildi' }[s]}</option>`)
    .join('');
  return `
    <div class="modal-form-grid modal-form-grid--2">
      <div style="grid-column:1/-1"><label for="qt-title">Başlık *</label><input id="qt-title" value="${esc(r.title)}"></div>
      <div><label for="qt-contact">Cari</label><select id="qt-contact"><option value="">Yok</option>${contactOptions}</select></div>
      <div><label for="qt-status">Durum</label><select id="qt-status">${statusOptions}</select></div>
      <div style="grid-column:1/-1">
        <div class="modal-section-title">Kalemler</div>
        <div id="qt-items">${renderQuoteItemRows(fin)}</div>
        <button type="button" class="btn btn-ghost btn-sm" style="margin-top:6px" onclick="addQuoteItemRow()">+ Kalem ekle</button>
      </div>
      <div style="grid-column:1/-1"><label for="qt-notes">Not</label><input id="qt-notes" value="${esc(r.notes)}"></div>
    </div>
  `;
}

function renderQuoteItemRows(fin) {
  return quoteItemsState
    .map(
      (it, idx) => `
        <div style="display:grid;grid-template-columns:${fin ? '2fr 1fr 1fr 1fr auto' : '2fr 1fr 1fr auto'};gap:6px;margin-bottom:6px;align-items:center">
          <input placeholder="Ürün/hizmet adı" value="${esc(it.description)}" oninput="updateQuoteItem(${idx}, 'description', this.value)">
          <input type="number" step="0.01" placeholder="Miktar" value="${it.quantity}" oninput="updateQuoteItem(${idx}, 'quantity', this.value)">
          <input placeholder="Birim" value="${esc(it.unit)}" oninput="updateQuoteItem(${idx}, 'unit', this.value)">
          ${fin ? `<input type="number" step="0.01" placeholder="Birim fiyat" value="${it.unit_price}" oninput="updateQuoteItem(${idx}, 'unit_price', this.value)">` : ''}
          <button type="button" class="btn btn-danger btn-sm" onclick="removeQuoteItemRow(${idx})" ${quoteItemsState.length <= 1 ? 'disabled' : ''}>×</button>
        </div>`,
    )
    .join('');
}

function updateQuoteItem(idx, field, value) {
  if (!quoteItemsState[idx]) return;
  quoteItemsState[idx][field] = field === 'description' || field === 'unit' ? value : parseFloat(value) || 0;
}

function addQuoteItemRow() {
  quoteItemsState.push({ description: '', quantity: 1, unit: 'adet', unit_price: 0 });
  const el = document.getElementById('qt-items');
  if (el) el.innerHTML = renderQuoteItemRows(hasPerm('financials.view'));
}

function removeQuoteItemRow(idx) {
  if (quoteItemsState.length <= 1) return;
  quoteItemsState.splice(idx, 1);
  const el = document.getElementById('qt-items');
  if (el) el.innerHTML = renderQuoteItemRows(hasPerm('financials.view'));
}

async function submitQuote(id) {
  try {
    const body = {
      title: document.getElementById('qt-title').value.trim(),
      contact_id: document.getElementById('qt-contact').value || null,
      status: document.getElementById('qt-status').value,
      notes: document.getElementById('qt-notes').value.trim() || null,
      items: quoteItemsState.map((it) => ({
        description: it.description.trim(),
        quantity: it.quantity,
        unit: it.unit || 'adet',
        unit_price: it.unit_price,
      })),
    };
    if (!body.title || body.items.some((i) => !i.description || !i.quantity)) {
      msgApp('Başlık ve tüm kalemlerin açıklama/miktarı zorunludur.', true);
      return;
    }
    if (id) await api('/v1/quotes/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/v1/quotes', { method: 'POST', body: JSON.stringify(body) });
    closeModal();
    loadQuotes();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteQuote(id) {
  if (!confirm('Bu teklif silinsin mi?')) return;
  try {
    await api('/v1/quotes/' + id, { method: 'DELETE' });
    loadQuotes();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Yenilenen İşlemler ——— */
let recurringAccountsCache = [];
async function loadRecurringTransactions() {
  const tb = document.getElementById('tb-recurring');
  const btn = document.getElementById('btn-recurring-new');
  if (btn) btn.classList.toggle('hidden', !hasPerm('treasury.manage'));
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(5);
    const [res, accRes] = await Promise.all([
      api('/v1/recurring-transactions'),
      api('/v1/treasury-accounts').catch(() => ({ data: [] })),
    ]);
    recurringAccountsCache = Array.isArray(accRes) ? accRes : accRes.data || [];
    const rows = res.data || [];
    const freqLabel = { once: 'Tek seferlik', daily: 'Günlük', weekly: 'Haftalık', monthly: 'Aylık', yearly: 'Yıllık' };
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(5, 'Kayıt yok', 'Kira gibi sabit gider/gelirleri veya ileri tarihli işlemleri planlayın.', hasPerm('treasury.manage') ? 'Yeni kayıt' : null, hasPerm('treasury.manage') ? 'openRecurringModal()' : null)
        : rows
            .map(
              (r) =>
                `<tr><td><strong>${esc(r.name)}</strong></td><td>${r.direction === 'in' ? 'Gelir' : 'Gider'} · ${fmt(Number(r.amount))}</td><td>${esc(freqLabel[r.frequency] || r.frequency)}</td><td>${r.next_run_at ? fmtDate(r.next_run_at) : '—'}${r.is_active ? '' : ' (pasif)'}</td><td class="td-actions">${
                  hasPerm('treasury.manage')
                    ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openRecurringModal(${r.id})" aria-label="Düzenle">Düzenle</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteRecurring(${r.id})" aria-label="Sil">Sil</button>`
                    : '—'
                }</td></tr>`,
            )
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(5, 'Yüklenemedi', e.message, null, null);
  }
}

async function openRecurringModal(id) {
  let r = { direction: 'out', frequency: 'monthly' };
  if (id) {
    const res = await api('/v1/recurring-transactions');
    r = (res.data || []).find((x) => x.id === id) || r;
  }
  const today = new Date().toISOString().slice(0, 10);
  const accOptions = recurringAccountsCache
    .map((a) => `<option value="${a.id}" ${r.treasury_account_id === a.id ? 'selected' : ''}>${esc(a.name)}</option>`)
    .join('');
  document.getElementById('modal-title').textContent = id ? 'Kaydı düzenle' : 'Yeni yenilenen işlem';
  document.getElementById('modal-body').innerHTML = `
    <div class="modal-form-grid modal-form-grid--2">
      <input type="hidden" id="rt-id" value="${id || ''}">
      <div style="grid-column:1/-1"><label for="rt-name">Ad *</label><input id="rt-name" value="${esc(r.name)}"></div>
      <div><label for="rt-account">Kasa/Banka hesabı *</label><select id="rt-account" ${id ? 'disabled' : ''}>${accOptions}</select></div>
      <div><label for="rt-dir">Yön *</label><select id="rt-dir" ${id ? 'disabled' : ''}><option value="in" ${r.direction === 'in' ? 'selected' : ''}>Gelir</option><option value="out" ${r.direction === 'out' ? 'selected' : ''}>Gider</option></select></div>
      <div><label for="rt-amount">Tutar *</label><input type="number" step="0.01" id="rt-amount" value="${r.amount ?? ''}"></div>
      <div><label for="rt-freq">Sıklık *</label><select id="rt-freq" ${id ? 'disabled' : ''}><option value="once" ${r.frequency === 'once' ? 'selected' : ''}>Tek seferlik (ileri tarihli)</option><option value="daily" ${r.frequency === 'daily' ? 'selected' : ''}>Günlük</option><option value="weekly" ${r.frequency === 'weekly' ? 'selected' : ''}>Haftalık</option><option value="monthly" ${(r.frequency ?? 'monthly') === 'monthly' ? 'selected' : ''}>Aylık</option><option value="yearly" ${r.frequency === 'yearly' ? 'selected' : ''}>Yıllık</option></select></div>
      <div><label for="rt-start">Başlangıç tarihi *</label><input type="date" id="rt-start" value="${d10(r.start_date) || today}" ${id ? 'disabled' : ''}></div>
      <div><label for="rt-end">Bitiş tarihi</label><input type="date" id="rt-end" value="${d10(r.end_date)}"></div>
      <div style="grid-column:1/-1"><label for="rt-desc">Açıklama</label><input id="rt-desc" value="${esc(r.description)}"></div>
      <div style="grid-column:1/-1"><label for="rt-notes">Not</label><input id="rt-notes" value="${esc(r.notes)}"></div>
    </div>
  `;
  document.getElementById('modal-foot').innerHTML = footSaveCancel('submitRecurring(' + (id || 'null') + ')', 'Kaydet');
  setModalWide(true);
  showModal();
}

async function submitRecurring(id) {
  try {
    if (id) {
      const body = {
        name: document.getElementById('rt-name').value.trim(),
        amount: parseFloat(document.getElementById('rt-amount').value) || 0,
        end_date: document.getElementById('rt-end').value || null,
        description: document.getElementById('rt-desc').value.trim() || null,
        notes: document.getElementById('rt-notes').value.trim() || null,
      };
      await api('/v1/recurring-transactions/' + id, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      const body = {
        treasury_account_id: parseInt(document.getElementById('rt-account').value, 10),
        name: document.getElementById('rt-name').value.trim(),
        direction: document.getElementById('rt-dir').value,
        amount: parseFloat(document.getElementById('rt-amount').value) || 0,
        frequency: document.getElementById('rt-freq').value,
        start_date: document.getElementById('rt-start').value,
        end_date: document.getElementById('rt-end').value || null,
        description: document.getElementById('rt-desc').value.trim() || null,
        notes: document.getElementById('rt-notes').value.trim() || null,
      };
      await api('/v1/recurring-transactions', { method: 'POST', body: JSON.stringify(body) });
    }
    closeModal();
    loadRecurringTransactions();
    msgApp('Kaydedildi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function deleteRecurring(id) {
  if (!confirm('Bu kayıt silinsin mi?')) return;
  try {
    await api('/v1/recurring-transactions/' + id, { method: 'DELETE' });
    loadRecurringTransactions();
    msgApp('Silindi.', false);
  } catch (e) {
    msgApp(e.message, true);
  }
}

async function runDueRecurring() {
  try {
    const res = await api('/v1/recurring-transactions/run-due', { method: 'POST' });
    msgApp(`${res.generated ?? 0} işlem üretildi.`, false);
    loadRecurringTransactions();
  } catch (e) {
    msgApp(e.message, true);
  }
}

/* ——— Döviz Kurları ——— */
const EXCHANGE_CURRENCY_NAMES = { USD: 'Amerikan Doları', EUR: 'Euro', GBP: 'İngiliz Sterlini', JPY: 'Japon Yeni', CHF: 'İsviçre Frangı' };
async function loadExchangeRates() {
  const tb = document.getElementById('tb-exchange-rates');
  const sub = document.getElementById('exchange-rates-updated');
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(2);
    const res = await api('/v1/exchange-rates');
    const rows = res.rates || [];
    if (sub) sub.textContent = res.updated_at ? `Son güncelleme: ${new Date(res.updated_at).toLocaleString('tr-TR')}` : '';
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(2, 'Kur bilgisi alınamadı', 'İnternet bağlantınızı kontrol edip yeniden deneyin.', null, null)
        : rows
            .map((r) => `<tr><td>${esc(EXCHANGE_CURRENCY_NAMES[r.code] || r.code)} <span class="modal-hint">(${esc(r.code)})</span></td><td class="num">${fmt(Number(r.try_equivalent))}</td></tr>`)
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(2, 'Yüklenemedi', e.message, null, null);
  }
}

/* ——— Hızlı Arama ——— */
let searchDebounceTimer = null;
function onSearchInput(value) {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => runSearch(value), 300);
}

async function runSearch(query) {
  const box = document.getElementById('search-results');
  if (!box) return;
  const q = (query || '').trim();
  if (q.length < 2) {
    box.innerHTML = '<p class="card-lead">Aramak için en az 2 karakter yazın.</p>';
    return;
  }
  box.innerHTML = '<p class="card-lead">Aranıyor…</p>';
  try {
    const res = await api('/v1/search?q=' + encodeURIComponent(q));
    const groups = res.data || {};
    const labels = { vehicles: 'Araçlar', contacts: 'Cariler', employees: 'Personel', partners: 'Ortaklar' };
    const keys = Object.keys(labels).filter((k) => (groups[k] || []).length > 0);
    if (keys.length === 0) {
      box.innerHTML = '<p class="card-lead">Sonuç bulunamadı.</p>';
      return;
    }
    box.innerHTML = keys
      .map(
        (k) => `
        <div class="card" style="margin-bottom:var(--space-3)">
          <h3 class="vdetail-section-title">${labels[k]} <span class="card-subcount">${groups[k].length}</span></h3>
          <ul style="list-style:none;padding:0;margin:0">
            ${groups[k].map((it) => `<li style="padding:8px 0;border-bottom:1px solid var(--border)"><strong>${esc(it.title)}</strong>${it.subtitle ? ` <span class="modal-hint">${esc(it.subtitle)}</span>` : ''}</li>`).join('')}
          </ul>
        </div>`,
      )
      .join('');
  } catch (e) {
    box.innerHTML = `<p class="modal-hint" style="color:var(--danger)">${esc(e.message)}</p>`;
  }
}

/* ——— Yaklaşan İşler ——— */
const UPCOMING_DUES_KIND_LABELS = {
  instrument: 'Çek/Senet',
  loan_installment: 'Kredi taksiti',
  vehicle_compliance: 'Araç uyumluluk',
};
async function loadUpcomingDuesPage(days) {
  const tb = document.getElementById('tb-upcoming-dues');
  const d = days || parseInt(document.getElementById('ud-days')?.value || '30', 10);
  try {
    msgApp('');
    tb.innerHTML = tableLoadingRow(4);
    const res = await api('/v1/upcoming-dues?days=' + d);
    const rows = res.items || [];
    tb.innerHTML =
      rows.length === 0
        ? emptyTableRow(4, 'Yaklaşan işlem yok', `Önümüzdeki ${d} gün içinde vadesi gelen kayıt bulunamadı.`, null, null)
        : rows
            .map(
              (r) =>
                `<tr><td>${esc(UPCOMING_DUES_KIND_LABELS[r.kind] || r.kind)}</td><td>${esc(r.title || '—')}</td><td>${fmtDate(r.due_date)}</td><td class="num">${r.amount != null ? fmt(Number(r.amount)) : '—'}</td></tr>`,
            )
            .join('');
  } catch (e) {
    msgApp(e.message, true);
    tb.innerHTML = emptyTableRow(4, 'Yüklenemedi', e.message, null, null);
  }
}
