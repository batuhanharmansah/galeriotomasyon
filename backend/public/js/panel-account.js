/**
 * Galeri panel — hesap yaşam döngüsü (KVKK / mağaza uyumu).
 *
 * panel-crud.js'ten SONRA yüklenir; onun global `api`, `showAppShell`, `doLogout`, `showLogin`,
 * `LS_TOKEN`, `LS_TENANT` ve `esc` yardımcılarını kullanır. Sağladıkları:
 *  - Kullanım Koşulları / KVKK onayı (ilk giriş ve sürüm değişince; kabul edilene kadar panel kilitli)
 *  - "Hesabım" penceresi: yasal bağlantılar, kişisel verileri JSON indirme, hesabı silme (şifre + sahip uyarısı)
 *  - 401 (oturum geçersiz) → otomatik çıkış, giriş ekranına dönüş
 */
(function () {
  'use strict';

  var LEGAL = [
    { href: '/gizlilik', label: 'Gizlilik Politikası' },
    { href: '/kvkk', label: 'KVKK Aydınlatma Metni' },
    { href: '/kullanim-kosullari', label: 'Kullanım Koşulları' },
    { href: '/cerez', label: 'Çerez Bildirimi' },
  ];

  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function legalLinksHtml() {
    return LEGAL.map(function (l) {
      return '<a href="' + l.href + '" target="_blank" rel="noopener">' + escHtml(l.label) + '</a>';
    }).join('');
  }

  function closeDialog() {
    var d = document.getElementById('account-dialog');
    if (d) d.remove();
    document.body.classList.remove('account-dialog-open');
  }

  /** Erişilebilir, odak tuzaklı basit diyalog. `locked` true ise Esc/dış tık kapatmaz. */
  function openDialog(opts) {
    closeDialog();
    var node = el(
      '<div id="account-dialog" class="account-dialog" role="presentation">' +
        '<div class="account-dialog__backdrop"></div>' +
        '<div class="account-dialog__card" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title" tabindex="-1">' +
        '<h2 id="account-dialog-title" class="account-dialog__title">' + escHtml(opts.title) + '</h2>' +
        '<div class="account-dialog__body"></div>' +
        '</div></div>',
    );
    node.querySelector('.account-dialog__body').innerHTML = opts.bodyHtml;
    document.body.appendChild(node);
    document.body.classList.add('account-dialog-open');

    var card = node.querySelector('.account-dialog__card');
    card.focus();

    function onKey(e) {
      if (!document.getElementById('account-dialog')) {
        document.removeEventListener('keydown', onKey, true);
        return;
      }
      if (e.key === 'Escape' && !opts.locked) {
        e.preventDefault();
        closeDialog();
        return;
      }
      if (e.key === 'Tab') {
        var f = card.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        var first = f[0];
        var last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', onKey, true);

    if (!opts.locked) {
      node.querySelector('.account-dialog__backdrop').addEventListener('click', closeDialog);
    }
    return node;
  }

  function setMsg(node, text, isErr) {
    var m = node.querySelector('.account-dialog__msg');
    if (!m) return;
    if (!text) {
      m.className = 'account-dialog__msg hidden';
      m.textContent = '';
      return;
    }
    m.className = 'account-dialog__msg msg ' + (isErr ? 'err' : 'ok');
    m.textContent = text;
  }

  /* ------------------------------------------------------------------ */
  /* Kullanım koşulları kapısı                                            */
  /* ------------------------------------------------------------------ */

  async function enforceTerms() {
    var me;
    try {
      me = await api('/v1/me', { method: 'GET', skipTenant: true });
    } catch (_) {
      return;
    }
    window.__panelMe = me;
    var terms = me && me.terms;
    if (!terms || !terms.requires_acceptance) return;

    var node = openDialog({
      title: 'Koşulları onaylayın',
      locked: true,
      bodyHtml:
        '<p>Devam etmeden önce Kullanım Koşulları\'nı ve KVKK Aydınlatma Metni\'ni okuyup kabul etmeniz gerekir.</p>' +
        '<p class="account-dialog__muted">Sürüm: ' + escHtml(terms.current_version) + '</p>' +
        '<nav class="account-dialog__links" aria-label="Hukuki metinler">' + legalLinksHtml() + '</nav>' +
        '<div class="account-dialog__msg hidden" role="alert"></div>' +
        '<label class="account-dialog__check"><input type="checkbox" id="terms-accept-check"> Kullanım Koşulları\'nı ve KVKK Aydınlatma Metni\'ni okudum, kabul ediyorum.</label>' +
        '<div class="account-dialog__actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" id="terms-logout">Çıkış yap</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="terms-accept" disabled>Kabul ediyorum</button>' +
        '</div>',
    });

    var check = node.querySelector('#terms-accept-check');
    var btn = node.querySelector('#terms-accept');
    check.addEventListener('change', function () {
      btn.disabled = !check.checked;
    });
    node.querySelector('#terms-logout').addEventListener('click', function () {
      closeDialog();
      doLogout();
    });
    btn.addEventListener('click', async function () {
      btn.disabled = true;
      setMsg(node, '');
      try {
        await api('/v1/me/accept-terms', {
          method: 'POST',
          skipTenant: true,
          body: JSON.stringify({ version: terms.current_version, accept: true }),
        });
        closeDialog();
      } catch (e) {
        setMsg(node, e.message, true);
        btn.disabled = !check.checked;
      }
    });
    check.focus();
  }

  /* ------------------------------------------------------------------ */
  /* Hesabım penceresi                                                    */
  /* ------------------------------------------------------------------ */

  async function downloadMyData(node, button) {
    button.disabled = true;
    setMsg(node, '');
    try {
      var res = await fetch('/api/v1/me/export', {
        headers: { Accept: 'application/json', Authorization: 'Bearer ' + localStorage.getItem(LS_TOKEN) },
      });
      if (!res.ok) {
        var j = null;
        try {
          j = await res.json();
        } catch (_) {}
        throw new Error((j && j.message) || 'Veriler dışa aktarılamadı (' + res.status + ').');
      }
      var blob = await res.blob();
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'kisisel-verilerim.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMsg(node, 'Verileriniz indirildi.', false);
    } catch (e) {
      setMsg(node, e.message, true);
    } finally {
      button.disabled = false;
    }
  }

  async function openAccountDialog() {
    var me = null;
    try {
      me = await api('/v1/me', { method: 'GET', skipTenant: true });
    } catch (e) {
      if (typeof msgApp === 'function') msgApp(e.message, true);
      return;
    }
    var owned = (me && me.owned_tenants_to_delete) || [];
    var ownerWarn = owned.length
      ? '<div class="account-dialog__warn" role="note"><strong>Galeri sahibisiniz.</strong> Aşağıdaki galerilerin tek sahibisiniz; hesabı silerseniz bu galerilerin <strong>TÜM verileri</strong> (araçlar, cariler, kasa, belgeler, ekip hesapları) kalıcı olarak silinir:<ul>' +
        owned.map(function (t) { return '<li>' + escHtml(t.name) + '</li>'; }).join('') +
        '</ul><label class="account-dialog__check"><input type="checkbox" id="acct-confirm-tenants"> Bu galerilerin tüm verilerinin kalıcı silineceğini anlıyorum.</label></div>'
      : '';

    var node = openDialog({
      title: 'Hesabım',
      bodyHtml:
        '<p class="account-dialog__muted">' + escHtml((me.user && me.user.email) || '') + '</p>' +
        '<h3 class="account-dialog__h3">Yasal metinler</h3>' +
        '<nav class="account-dialog__links" aria-label="Hukuki metinler">' + legalLinksHtml() + '</nav>' +
        '<h3 class="account-dialog__h3">Verilerim (KVKK)</h3>' +
        '<p>Hesabınıza ait kişisel verileri JSON dosyası olarak indirebilirsiniz.</p>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="acct-export">Verilerimi indir</button>' +
        '<div class="account-dialog__msg hidden" role="alert"></div>' +
        '<h3 class="account-dialog__h3 account-dialog__h3--danger">Hesabımı sil</h3>' +
        '<p>Hesabınız ve kişisel verileriniz kalıcı olarak silinir. Bu işlem geri alınamaz.</p>' +
        ownerWarn +
        '<div class="login-field"><label for="acct-password">Onay için şifrenizi girin</label>' +
        '<input type="password" id="acct-password" class="login-input" autocomplete="current-password"></div>' +
        '<div class="account-dialog__actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" id="acct-close">Kapat</button>' +
        '<button type="button" class="btn btn-danger btn-sm" id="acct-delete">Hesabımı kalıcı olarak sil</button>' +
        '</div>',
    });

    node.querySelector('#acct-close').addEventListener('click', closeDialog);
    node.querySelector('#acct-export').addEventListener('click', function (e) {
      downloadMyData(node, e.currentTarget);
    });

    var delBtn = node.querySelector('#acct-delete');
    delBtn.addEventListener('click', async function () {
      var pw = node.querySelector('#acct-password').value;
      if (!pw) {
        setMsg(node, 'Onay için şifrenizi girin.', true);
        return;
      }
      var confirmEl = node.querySelector('#acct-confirm-tenants');
      if (owned.length && !(confirmEl && confirmEl.checked)) {
        setMsg(node, 'Galeri verilerinin silineceğini onaylamanız gerekiyor.', true);
        return;
      }
      delBtn.disabled = true;
      setMsg(node, '');
      try {
        await api('/v1/me', {
          method: 'DELETE',
          skipTenant: true,
          body: JSON.stringify({ password: pw, confirm_tenant_deletion: Boolean(confirmEl && confirmEl.checked) }),
        });
        closeDialog();
        localStorage.removeItem(LS_TOKEN);
        localStorage.removeItem(LS_TENANT);
        showLogin();
        if (typeof msgAuth === 'function') msgAuth('Hesabınız silindi.', false);
      } catch (e) {
        setMsg(node, e.message, true);
        delBtn.disabled = false;
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Entegrasyon                                                          */
  /* ------------------------------------------------------------------ */

  // showAppShell: girişte ve sayfa yenilemede çağrılır → ardından koşul onayını kontrol et.
  var origShell = window.showAppShell;
  if (typeof origShell === 'function') {
    window.showAppShell = async function () {
      var out = await origShell.apply(this, arguments);
      enforceTerms();
      return out;
    };
  }

  // 401: token iptal/süresi dolmuş → yerel oturumu temizle, giriş ekranına dön.
  var origApi = window.api;
  if (typeof origApi === 'function') {
    window.api = async function (path) {
      try {
        return await origApi.apply(this, arguments);
      } catch (e) {
        var hadToken = Boolean(localStorage.getItem(LS_TOKEN));
        if (hadToken && String(path) !== '/v1/login' && e && e.message === 'Unauthenticated.') {
          closeDialog();
          localStorage.removeItem(LS_TOKEN);
          localStorage.removeItem(LS_TENANT);
          showLogin();
          if (typeof msgAuth === 'function') msgAuth('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.', true);
        }
        throw e;
      }
    };
  }

  window.openAccountDialog = openAccountDialog;
})();
