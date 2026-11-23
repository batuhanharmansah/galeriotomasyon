<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    @if(config('app.debug'))
    <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
    <meta http-equiv="Pragma" content="no-cache">
    <meta http-equiv="Expires" content="0">
    @endif
    <title>Galeri Yönetim</title>
    @vite(['resources/css/panel.css'])
    <style>
        /* Hesap / KVKK (public/js/panel-account.js) — panel.css token'larını kullanır */
        .login-legal { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); margin: var(--space-3) 0 0; font-size: 0.75rem; }
        .login-legal a { color: var(--muted); text-decoration: underline; }
        .login-legal a:hover, .login-legal a:focus-visible { color: var(--text); outline: none; box-shadow: var(--focus-ring); border-radius: 4px; }
        body.account-dialog-open { overflow: hidden; }
        .account-dialog { position: fixed; inset: 0; z-index: 2000; display: grid; place-items: center; padding: var(--space-4); }
        .account-dialog__backdrop { position: absolute; inset: 0; background: rgba(5, 8, 20, 0.78); }
        .account-dialog__card { position: relative; width: min(560px, 100%); max-height: 92vh; overflow: auto; background: var(--page-bg-mid); color: var(--text); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: var(--space-6); box-shadow: var(--shadow-lg); outline: none; }
        .account-dialog__title { margin: 0 0 var(--space-3); font-size: 1.25rem; }
        .account-dialog__h3 { margin: var(--space-6) 0 var(--space-2); font-size: 1rem; color: var(--primary-glow); }
        .account-dialog__h3--danger { color: var(--danger); }
        .account-dialog__muted { color: var(--muted); font-size: 0.85rem; margin: 0 0 var(--space-3); }
        .account-dialog__links { display: flex; flex-wrap: wrap; gap: var(--space-3); margin: var(--space-3) 0; }
        .account-dialog__links a { color: var(--primary-glow); text-decoration: underline; }
        .account-dialog__links a:focus-visible { outline: none; box-shadow: var(--focus-ring); border-radius: 4px; }
        .account-dialog__check { display: flex; gap: var(--space-2); align-items: flex-start; margin: var(--space-3) 0; font-size: 0.9rem; cursor: pointer; }
        .account-dialog__warn { background: var(--warning-muted); border: 1px solid var(--warning); border-radius: var(--radius-md); padding: var(--space-3) var(--space-4); margin: var(--space-3) 0; font-size: 0.9rem; }
        .account-dialog__warn ul { margin: var(--space-2) 0; padding-left: 1.25rem; }
        .account-dialog__actions { display: flex; justify-content: flex-end; gap: var(--space-3); margin-top: var(--space-4); }
        .account-dialog__msg { margin: var(--space-3) 0; }
    </style>
    <style>
        .photo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: var(--space-3); margin-top: var(--space-2); }
        .photo-grid--preview { margin-top: var(--space-3); }
        .photo-thumb { position: relative; margin: 0; border-radius: var(--radius-sm); overflow: hidden; border: 1px solid var(--border); background: var(--surface-raise); }
        .photo-thumb img { width: 100%; height: 110px; object-fit: cover; display: block; }
        .photo-thumb figcaption { font-size: 0.72rem; color: var(--muted); padding: 4px 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .photo-thumb--pending { border-style: dashed; }
        .photo-thumb-del { position: absolute; top: 4px; right: 4px; width: 24px; height: 24px; border-radius: 999px; border: 0; background: rgba(220, 38, 38, 0.92); color: #fff; font-size: 16px; line-height: 1; cursor: pointer; display: grid; place-items: center; box-shadow: var(--shadow-sm); }
        .photo-thumb-del:hover, .photo-thumb-del:focus { background: #b91c1c; outline: none; }
        .file-picker { display: inline-flex; align-items: center; gap: var(--space-2); margin-top: var(--space-3); padding: 10px 14px; border-radius: var(--radius-sm); border: 1px dashed var(--border); background: var(--surface-raise); color: var(--text); cursor: pointer; font-size: 0.9rem; }
        .file-picker:hover { border-color: var(--primary); color: var(--primary); }
        .file-picker input[type="file"] { display: none; }

        /* Yükleme ilerleme göstergesi */
        .upload-progress { margin-top: var(--space-3); display: flex; flex-direction: column; gap: 6px; }
        .upload-progress.hidden { display: none; }
        .upload-progress-bar {
            height: 8px; background: var(--surface-raise); border: 1px solid var(--border);
            border-radius: 999px; overflow: hidden;
        }
        .upload-progress-bar-fill {
            height: 100%; width: 0%; background: linear-gradient(90deg, var(--primary) 0%, #6366f1 100%);
            transition: width 0.2s ease;
        }
        .upload-progress-text { font-size: 0.82rem; color: var(--muted); font-variant-numeric: tabular-nums; }

        /* Düğmede küçük spinner (modal primary busy) */
        .btn .spinner {
            width: 14px; height: 14px; border-radius: 50%;
            border: 2px solid rgba(255,255,255,0.4); border-top-color: #fff;
            display: inline-block; margin-right: 8px; vertical-align: -2px;
            animation: btn-spin 0.7s linear infinite;
        }
        .btn.is-busy { cursor: progress; opacity: 0.9; }
        .btn[disabled], .btn.is-busy[disabled] { pointer-events: none; }
        @keyframes btn-spin { to { transform: rotate(360deg); } }

        /* Tablo hizalama düzeltmesi: num sütunları hem başlık hem hücrelerde sağa yaslansın */
        table.data th.num, table.data td.num { text-align: right; font-variant-numeric: tabular-nums; }
        /* Aksiyon sütunu düğmeleri satır içinde hizalı kalsın */
        table.data td.td-actions { white-space: nowrap; text-align: right; }
        table.data th:last-child, table.data td.td-actions { padding-right: 0.85rem; }
        /* Plaka / ad gibi ilk sütunların çok genişlemesini engelle */
        table.data th:first-child, table.data td:first-child { white-space: nowrap; }

        /* Tıklanabilir satır (araç listesi vb.) */
        table.data tr.row-link { cursor: pointer; }
        table.data tr.row-link:hover { background: var(--surface-raise); }
        table.data tr.row-link:focus-within { outline: 2px solid var(--primary); outline-offset: -2px; }

        /* Paylaşım modalı */
        .share-status-row {
            display: flex;
            align-items: center;
            gap: var(--space-3);
            flex-wrap: wrap;
            margin: 0 0 var(--space-3);
        }
        .share-pill {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 4px 10px;
            border-radius: 999px;
            font-size: 0.75rem;
            font-weight: 700;
            letter-spacing: 0.02em;
        }
        .share-pill--active {
            background: var(--success-muted);
            color: var(--success); /* koyu zeminde AA (#166534 ≈1.8:1 idi) */
            border: 1px solid #86efac;
        }
        .share-pill-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: var(--success);
            box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2);
            animation: share-pulse 1.6s ease-in-out infinite;
        }
        @keyframes share-pulse {
            0%, 100% { box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.22); }
            50% { box-shadow: 0 0 0 6px rgba(34, 197, 94, 0.08); }
        }
        .share-pill-meta {
            color: var(--muted);
            font-size: 0.78rem;
            font-weight: 500;
        }
        .share-url-card {
            background: var(--surface-raise);
            border: 1px solid var(--border);
            border-radius: var(--radius-md);
            padding: var(--space-3) var(--space-4);
            margin: 0 0 var(--space-3);
            display: flex;
            flex-direction: column;
            gap: 4px;
            position: relative;
        }
        .share-url-label {
            color: var(--muted);
            font-size: 0.68rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.08em;
        }
        .share-url-text {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 0.82rem;
            color: var(--text);
            word-break: break-all;
            line-height: 1.45;
            user-select: all;
        }
        .share-actions-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: var(--space-2);
            margin: 0 0 var(--space-3);
        }
        .share-action-btn {
            width: 100% !important;
            min-height: 42px;
            justify-content: center;
            gap: 8px;
            text-decoration: none;
            transition: background 0.15s, color 0.15s, transform 0.05s;
        }
        .share-action-btn svg { flex-shrink: 0; }
        .share-action-btn--copied {
            background: var(--success) !important;
            color: #fff !important;
            border-color: var(--success) !important;
            opacity: 1 !important;
        }
        @media (max-width: 480px) {
            .share-actions-grid { grid-template-columns: 1fr; }
        }
        .share-manage-row {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-2);
            justify-content: flex-end;
            padding-top: var(--space-3);
            border-top: 1px dashed var(--border);
        }
        .share-manage-btn { white-space: nowrap; }
        .share-empty-state {
            text-align: center;
            padding: var(--space-5) var(--space-4);
            background: var(--surface-raise);
            border: 1px dashed var(--border);
            border-radius: var(--radius-md);
            margin: 0 0 var(--space-2);
        }
        .share-empty-icon {
            width: 56px;
            height: 56px;
            margin: 0 auto var(--space-3);
            display: grid;
            place-items: center;
            border-radius: 50%;
            background: linear-gradient(135deg, #dbeafe, #ede9fe);
            color: var(--primary);
        }
        .share-empty-title {
            font-weight: 700;
            font-size: 1.02rem;
            margin: 0 0 var(--space-2);
            color: var(--text);
            letter-spacing: -0.01em;
        }
        .share-empty-lead {
            color: var(--muted);
            font-size: 0.86rem;
            margin: 0 auto var(--space-4);
            line-height: 1.55;
            max-width: 30rem;
        }
        .share-empty-cta {
            width: auto !important;
            padding: 0.65rem 1.35rem;
        }

        /* Fotoğraf lightbox */
        .lightbox {
            position: fixed; inset: 0; z-index: 2000;
            background: rgba(6, 10, 22, 0.92);
            display: grid; place-items: center;
            opacity: 0; pointer-events: none; transition: opacity 0.15s ease;
        }
        .lightbox.is-open { opacity: 1; pointer-events: auto; }
        .lightbox-content { position: relative; max-width: min(92vw, 1400px); max-height: 88vh; display: flex; align-items: center; justify-content: center; }
        .lightbox-img {
            max-width: 92vw; max-height: 88vh; object-fit: contain; display: block;
            border-radius: var(--radius-md); box-shadow: 0 30px 80px rgba(0,0,0,0.5);
            background: #0b1020;
        }
        .lightbox-close, .lightbox-nav {
            position: absolute; border: 0; background: rgba(15, 23, 42, 0.7); color: #fff;
            border-radius: 999px; cursor: pointer; display: grid; place-items: center;
            transition: background 0.15s, transform 0.15s;
        }
        .lightbox-close:hover, .lightbox-nav:hover:not([disabled]) { background: rgba(59,130,246,0.9); }
        .lightbox-close { top: 20px; right: 20px; width: 44px; height: 44px; font-size: 22px; line-height: 1; }
        .lightbox-nav { top: 50%; transform: translateY(-50%); width: 52px; height: 52px; font-size: 28px; line-height: 1; }
        .lightbox-nav--prev { left: max(16px, calc(50vw - 46vw)); }
        .lightbox-nav--next { right: max(16px, calc(50vw - 46vw)); }
        .lightbox-nav[disabled] { opacity: 0.3; cursor: not-allowed; }
        .lightbox-meta {
            position: absolute; bottom: -44px; left: 0; right: 0; text-align: center;
            color: rgba(255,255,255,0.85); font-size: 0.85rem; letter-spacing: 0.02em;
        }
        .lightbox-meta-name { color: #fff; font-weight: 600; margin-right: 8px; }
        .photo-grid .photo-thumb a { cursor: zoom-in; }
        @media (max-width: 640px) {
            .lightbox-nav { width: 42px; height: 42px; font-size: 22px; }
            .lightbox-nav--prev { left: 8px; }
            .lightbox-nav--next { right: 8px; }
        }

        /* Araç detay sayfası */
        .vdetail-toolbar { padding: var(--space-4) var(--space-5) 0; }
        .vdetail-toolbar-actions { margin-left: auto; display: inline-flex; gap: var(--space-2); flex-wrap: wrap; }
        .vdetail-section { padding: var(--space-4) var(--space-5); border-top: 1px solid var(--border); }
        .vdetail-section:first-of-type { border-top: 0; }
        .vdetail-section-title { margin: 0 0 var(--space-3); font-size: 0.96rem; font-weight: 700; color: var(--text); display: flex; align-items: center; gap: var(--space-2); }
        .vdetail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--space-3) var(--space-4); }
        .vdetail-field { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .vdetail-label { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
        .vdetail-value { font-size: 0.95rem; color: var(--text); font-weight: 600; word-break: break-word; }
        .vdetail-value--muted { color: var(--muted); font-weight: 500; }
        .vdetail-value--num { font-variant-numeric: tabular-nums; }
        .vdetail-value--pos { color: var(--success); }
        .vdetail-value--neg { color: var(--danger); }
        .vdetail-notes { white-space: pre-wrap; line-height: 1.5; color: var(--text); }
        .vdetail-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: var(--space-3); }
        .vdetail-kpi { padding: var(--space-4); border-radius: var(--radius-sm); background: var(--surface-raise); border: 1px solid var(--border); }
        .vdetail-kpi .k-label { display: block; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
        .vdetail-kpi .k-value { display: block; font-size: 1.25rem; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
        .vdetail-chip { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 600; background: var(--primary-muted); color: var(--primary); }
        .vdetail-chip--warn { background: #fef3c7; color: #b45309; }
        .vdetail-chip--ok { background: var(--success-muted); color: var(--success); }
        .vdetail-chip--danger { background: var(--danger-muted); color: var(--danger); }

        /* Araç durumu - hasar & boya & bakım */
        .condition-summary-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
            gap: var(--space-3);
            margin-bottom: var(--space-4);
        }
        .condition-stat {
            padding: var(--space-3) var(--space-4);
            border-radius: var(--radius-sm);
            background: var(--surface-raise);
            border: 1px solid var(--border);
        }
        .condition-stat .cs-label {
            display: block;
            font-size: 0.72rem;
            color: var(--muted);
            text-transform: uppercase;
            letter-spacing: 0.06em;
        }
        .condition-stat .cs-value {
            display: block;
            font-size: 1.15rem;
            font-weight: 700;
            margin-top: 4px;
            color: var(--text);
        }
        .condition-stat--ok .cs-value { color: var(--success, #16a34a); }
        .condition-stat--warn .cs-value { color: var(--warning, #f59e0b); }
        .condition-stat--danger .cs-value { color: var(--danger, #dc2626); }

        .body-panel-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: var(--space-2) var(--space-3);
        }
        .body-panel-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 8px 12px;
            border-radius: var(--radius-sm);
            background: var(--surface-raise);
            border: 1px solid var(--border);
            gap: var(--space-2);
        }
        .body-panel-row .bp-name {
            font-size: 0.86rem;
            color: var(--text);
            font-weight: 500;
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .body-panel-row select {
            min-width: 120px;
            padding: 4px 8px;
            font-size: 0.82rem;
            border: 1px solid var(--border);
            border-radius: var(--radius-sm);
            background: var(--surface);
            color: var(--text);
        }
        .bp-chip {
            display: inline-block;
            padding: 2px 10px;
            border-radius: 999px;
            font-size: 0.75rem;
            font-weight: 600;
            white-space: nowrap;
        }
        .bp-chip--original { background: rgba(22,163,74,0.15); color: var(--success, #22d3a5); }
        .bp-chip--painted { background: #fef3c7; color: #b45309; }
        .bp-chip--local_paint { background: #fde68a; color: #92400e; }
        .bp-chip--replaced { background: rgba(220,38,38,0.15); color: var(--danger, #f87171); }
        .bp-chip--damaged { background: rgba(220,38,38,0.2); color: #fca5a5; }

        /* Bakım geçmişi kartları */
        .maintenance-list {
            display: flex;
            flex-direction: column;
            gap: var(--space-3);
        }
        .maintenance-card {
            padding: var(--space-4);
            background: var(--surface-raise);
            border: 1px solid var(--border);
            border-radius: var(--radius-sm);
            display: grid;
            grid-template-columns: 1fr auto;
            gap: var(--space-2) var(--space-3);
        }
        .maintenance-card .mc-head {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: var(--space-2);
        }
        .maintenance-card .mc-date {
            font-weight: 700;
            color: var(--text);
            font-variant-numeric: tabular-nums;
        }
        .maintenance-card .mc-type {
            display: inline-block;
            padding: 2px 10px;
            border-radius: 999px;
            font-size: 0.75rem;
            font-weight: 600;
            background: var(--primary-muted);
            color: var(--primary);
        }
        .maintenance-card .mc-service {
            font-size: 0.9rem;
            color: var(--text);
            font-weight: 500;
        }
        .maintenance-card .mc-desc {
            grid-column: 1 / -1;
            color: var(--muted);
            font-size: 0.88rem;
            line-height: 1.45;
            white-space: pre-wrap;
        }
        .maintenance-card .mc-meta {
            grid-column: 1 / -1;
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-3);
            font-size: 0.8rem;
            color: var(--muted);
        }
        .maintenance-card .mc-meta strong { color: var(--text); font-weight: 600; }
        .maintenance-card .mc-cost {
            font-weight: 700;
            color: var(--text);
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
        }
        .maintenance-card .mc-actions {
            display: inline-flex;
            gap: var(--space-1);
            align-items: flex-start;
        }
        .maintenance-card .mc-next {
            font-size: 0.8rem;
            color: #b45309;
            background: #fef3c7;
            padding: 4px 10px;
            border-radius: 999px;
            display: inline-block;
            margin-top: 4px;
        }

        /* Modal sekmeleri */
        .vehicle-form-tabs {
            display: flex;
            gap: 2px;
            border-bottom: 1px solid var(--border);
            margin: 0 calc(-1 * var(--space-5)) var(--space-4);
            padding: 0 var(--space-5);
            overflow-x: auto;
        }
        .vehicle-form-tab {
            border: 0;
            background: none;
            padding: 10px 14px;
            font-size: 0.88rem;
            font-weight: 500;
            color: var(--muted);
            cursor: pointer;
            border-bottom: 2px solid transparent;
            white-space: nowrap;
            transition: color 0.15s, border-color 0.15s;
        }
        .vehicle-form-tab:hover { color: var(--text); }
        .vehicle-form-tab.is-active {
            color: var(--primary);
            border-bottom-color: var(--primary);
            font-weight: 600;
        }
        .vehicle-form-pane { display: none; }
        .vehicle-form-pane.is-active { display: block; }

        /* Katlanabilir kart (details/summary) */
        .card.card--collapsible { padding: 0; overflow: hidden; }
        .card--collapsible > .card-collapse-head {
            list-style: none;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: var(--space-3);
            padding: var(--space-4) var(--space-5);
            user-select: none;
            font-weight: 600;
            color: var(--text);
            transition: background 0.15s;
        }
        .card--collapsible > .card-collapse-head::-webkit-details-marker { display: none; }
        .card--collapsible > .card-collapse-head:hover { background: var(--surface-raise); }
        .card-collapse-title { font-size: 1.02rem; }
        .card-collapse-hint { margin-left: auto; font-size: 0.78rem; }
        .card-collapse-chevron { transition: transform 0.2s ease; color: var(--muted); flex-shrink: 0; }
        .card--collapsible[open] > .card-collapse-head .card-collapse-chevron { transform: rotate(180deg); }
        .card--collapsible[open] > .card-collapse-head .card-collapse-hint { display: none; }
        .card--collapsible[open] > .card-collapse-head { border-bottom: 1px solid var(--border); }
        .card-collapse-body { padding: var(--space-5); }
        .card-collapse-body > :first-child { margin-top: 0; }

        /* Gün sonu sayfası */
        .daily-close-toolbar { flex-wrap: wrap; gap: var(--space-3); }
        .daily-close-nav { display: inline-flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
        .daily-close-nav input[type="date"] {
            padding: 0.45rem 0.7rem;
            border: 1px solid var(--border);
            border-radius: var(--radius-sm);
            background: var(--surface-raise);
            color: var(--text);
            font-size: 0.88rem;
        }
        .daily-close-summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
            gap: var(--space-3);
            margin-top: var(--space-4);
        }
        .daily-close-summary .dc-kpi {
            padding: var(--space-4);
            border-radius: var(--radius-sm);
            background: var(--surface-raise);
            border: 1px solid var(--border);
        }
        .dc-kpi-label { display: block; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
        .dc-kpi-value { display: block; font-size: 1.25rem; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
        .dc-kpi--in .dc-kpi-value { color: var(--success, #16a34a); }
        .dc-kpi--out .dc-kpi-value { color: var(--danger, #dc2626); }
        .dc-kpi--net.dc-net-neg .dc-kpi-value { color: var(--danger, #dc2626); }
        .dc-kpi--net.dc-net-pos .dc-kpi-value { color: var(--success, #16a34a); }
        .card-subtitle { margin: 0 0 var(--space-2) 0; font-size: 1rem; display: flex; align-items: center; gap: var(--space-2); }
        .card-subcount { font-size: 0.78rem; color: var(--muted); font-weight: 500; }
        .dc-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.72rem; font-weight: 600; }
        .dc-badge--in { background: rgba(22,163,74,0.12); color: #16a34a; }
        .dc-badge--out { background: rgba(220,38,38,0.12); color: #dc2626; }

        /* Dashboard grafik iyileştirmeleri */
        .dash-chart-card { display: flex; flex-direction: column; }
        .dash-chart-body { flex: 1; min-height: 180px; }
        .dash-chart-body > svg.dash-svg { width: 100%; height: auto; max-height: 240px; display: block; }
        .dash-svg-baseline {
            stroke: var(--border);
            stroke-width: 1;
            stroke-dasharray: 3 4;
            opacity: 0.7;
        }
        .dash-svg-value {
            fill: var(--text);
            font-size: 10.5px;
            font-weight: 600;
            font-family: var(--font-sans);
            font-variant-numeric: tabular-nums;
        }
        .dash-svg-value--muted { fill: var(--muted); font-weight: 500; }
        .dash-svg-label {
            fill: var(--muted);
            font-size: 10.5px;
            font-family: var(--font-sans);
        }
        .dash-svg-dot-pos { fill: var(--success, #16a34a); stroke: var(--surface); stroke-width: 2; }
        .dash-svg-dot-neg { fill: var(--danger, #dc2626); stroke: var(--surface); stroke-width: 2; }
        .dash-svg-bar {
            fill: var(--primary);
            opacity: 0.9;
            transition: opacity 0.15s ease;
        }
        .dash-svg-bar:hover { opacity: 1; }
    </style>
</head>
<body>

@php
    $dashFrom = now()->startOfMonth()->format('Y-m-d');
    $dashTo = now()->endOfMonth()->format('Y-m-d');
@endphp

{{-- ——— LOGIN ——— --}}
<div id="view-login" class="login-page">
    <div class="login-split">
        <aside class="login-pitch" aria-label="Özellikler">
            <div class="login-pitch-inner">
                <p class="login-pitch-brand">Galeri<span>ERP</span></p>
                <h1 class="login-pitch-title">Galeri işlerinizi tek panelden yönetin</h1>
                <p class="login-pitch-lead">Araç stoku, cari hesaplar, kasa ve evraklar aynı yerde; tekrar eden işleri azaltır, günü kapatmayı hızlandırır.</p>
                <ul class="login-pitch-list">
                    <li>
                        <span class="login-pitch-check" aria-hidden="true"></span>
                        <span><strong>Hızlı günlük iş</strong> Araç kayıtları, cari bakiyeler ve kasa hareketlerine tek bakışta ulaşın.</span>
                    </li>
                    <li>
                        <span class="login-pitch-check" aria-hidden="true"></span>
                        <span><strong>Daha az kağıt karmaşası</strong> Çek, senet ve masrafları dijital takip edin; vadeleri kaçırmayın.</span>
                    </li>
                    <li>
                        <span class="login-pitch-check" aria-hidden="true"></span>
                        <span><strong>Ekip için düzen</strong> Rol bazlı yetkiler; herkes sadece ihtiyaç duyduğu menüyü görür.</span>
                    </li>
                    <li>
                        <span class="login-pitch-check" aria-hidden="true"></span>
                        <span><strong>Raporlara hazır veri</strong> Dönemsel özetler için kayıtlar tek sistemde toplanır.</span>
                    </li>
                </ul>
            </div>
        </aside>
        <div class="login-gate">
            <div class="login-gate-gradient" aria-hidden="true"></div>
            <div class="login-gate-shine" aria-hidden="true"></div>
            <div class="login-gate-inner">
                <div class="login-card">
                    <header class="login-header">
                        <p class="login-brand login-brand--on-dark">Galeri<span>ERP</span></p>
                        <h2 id="login-heading" class="login-title login-title--on-dark">Giriş yapın</h2>
                        <p class="login-lead login-lead--on-dark">Kurumsal e-posta ve şifrenizle panele girin.</p>
                    </header>
                    <div id="msg-auth" class="msg login-msg hidden" role="alert"></div>
                    <form id="form-login" class="login-form" action="#" method="post" novalidate onsubmit="event.preventDefault(); doLogin();">
                        <div class="login-field">
                            <label for="login-email">E-posta</label>
                            <input type="email" id="login-email" name="email" class="login-input" autocomplete="username" placeholder="ornek@firma.com" required>
                        </div>
                        <div class="login-field">
                            <label for="login-pass">Şifre</label>
                            <input type="password" id="login-pass" name="password" class="login-input" autocomplete="current-password" placeholder="••••••••" required>
                        </div>
                        <button type="submit" class="btn btn-primary login-submit">Giriş yap</button>
                    </form>
                    <p class="login-footnote login-footnote--in-card">Şifrenizi paylaşmayın. Erişim için yöneticinize danışın.</p>
                    <nav class="login-legal" aria-label="Hukuki metinler">
                        <a href="{{ url('/gizlilik') }}" target="_blank" rel="noopener">Gizlilik</a>
                        <a href="{{ url('/kvkk') }}" target="_blank" rel="noopener">KVKK Aydınlatma</a>
                        <a href="{{ url('/kullanim-kosullari') }}" target="_blank" rel="noopener">Kullanım Koşulları</a>
                        <a href="{{ url('/cerez') }}" target="_blank" rel="noopener">Çerezler</a>
                    </nav>
                </div>
            </div>
        </div>
    </div>
</div>

{{-- ——— APP ——— --}}
<div id="view-app" class="hidden">
    <div class="sidebar-overlay" id="sidebar-overlay" onclick="closeSidebar()" role="presentation"></div>
    <aside class="sidebar" id="sidebar" aria-label="Ana menü">
        <div class="sidebar-brand">Galeri<span>ERP</span></div>
        <nav class="sidebar-nav">
            <button type="button" class="nav-item active" data-require="dashboard.view" data-page="dashboard" onclick="goPage('dashboard')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                Ana sayfa
            </button>
            <button type="button" class="nav-item" data-require="dashboard.view" data-page="day_close" onclick="goPage('day_close')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14l2 2 4-4"/></svg>
                Gün sonu
            </button>
            <button type="button" class="nav-item" data-require="dashboard.view" data-page="search" onclick="goPage('search')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                Hızlı arama
            </button>
            <button type="button" class="nav-item" data-require="dashboard.view" data-page="upcoming_dues" onclick="goPage('upcoming_dues')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>
                Yaklaşan işler
            </button>
            <button type="button" class="nav-item" data-require="vehicles.view" data-page="vehicles" onclick="goPage('vehicles')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="7" width="16" height="10" rx="1"/><path d="M18 11h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-1"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="15.5" cy="17.5" r="2.5"/></svg>
                Araçlar
            </button>
            <button type="button" class="nav-item" data-require-all="vehicle_sales.view,financials.view" data-page="vehicle_sales" onclick="goPage('vehicle_sales')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3h18v4H3z"/><path d="M5 7l2 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l2-12"/><path d="M9 11v6M15 11v6"/></svg>
                Araç satışları
            </button>
            <button type="button" class="nav-item" data-require="products.view" data-page="products" onclick="goPage('products')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                Ürün yönetimi
            </button>
            <button type="button" class="nav-item" data-require="quotes.view" data-page="quotes" onclick="goPage('quotes')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/><line x1="9" y1="11" x2="12" y2="11"/></svg>
                Teklifler
            </button>
            <button type="button" class="nav-item" data-require="contacts.view" data-page="contacts" onclick="goPage('contacts')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                Cariler
            </button>
            <button type="button" class="nav-item" data-require="treasury.view" data-page="treasury" onclick="goPage('treasury')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01"/><path d="M6 12h12v4H6z"/></svg>
                Kasa &amp; banka
            </button>
            <button type="button" class="nav-item" data-require="treasury.view" data-page="digital_wallets" onclick="goPage('digital_wallets')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="1" y="5" width="22" height="14" rx="2"/><path d="M1 10h22"/></svg>
                Dijital cüzdan
            </button>
            <button type="button" class="nav-item" data-require="treasury.view" data-page="recurring" onclick="goPage('recurring')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                Yenilenen işlemler
            </button>
            <button type="button" class="nav-item" data-require="treasury.view" data-page="budgets" onclick="goPage('budgets')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
                Bütçe planlama
            </button>
            <button type="button" class="nav-item" data-require="dashboard.view" data-page="exchange_rates" onclick="goPage('exchange_rates')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                Döviz kurları
            </button>
            <button type="button" class="nav-item" data-require="expenses.view" data-page="expenses" onclick="goPage('expenses')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></svg>
                Masraflar
            </button>
            <button type="button" class="nav-item" data-require="instruments.view" data-page="instruments" onclick="goPage('instruments')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4h16v12H4z"/><path d="M8 20h8"/><path d="M12 16v4"/></svg>
                Çek &amp; senet
            </button>
            <button type="button" class="nav-item" data-require="loans.view" data-page="loans" onclick="goPage('loans')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                Krediler
            </button>
            <button type="button" class="nav-item" data-require="employees.view" data-page="employees" onclick="goPage('employees')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Personel
            </button>
            <button type="button" class="nav-item" data-require="partners.view" data-page="partners" onclick="goPage('partners')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                Ortaklar
            </button>
            <button type="button" class="nav-item" data-require="fixed_assets.view" data-page="fixed_assets" onclick="goPage('fixed_assets')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>
                Demirbaşlar
            </button>
            <button type="button" class="nav-item" data-require="users.manage" data-page="team" onclick="goPage('team')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/><path d="M19 8v4M17 10h4"/></svg>
                Ekip &amp; yetkiler
            </button>
            <div class="sidebar-section-label" role="presentation">Analiz</div>
            <button type="button" class="nav-item" data-require="audit_logs.view" data-page="activity" onclick="goPage('activity')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                Aktivite günlüğü
            </button>
            <button type="button" class="nav-item" data-require="analytics.view" data-page="profit_compare" onclick="goPage('profit_compare')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 12l4-4 4 4 6-6"/><path d="M21 16V9h-7"/></svg>
                Kâr karşılaştırma
            </button>
            <button type="button" class="nav-item" data-require="analytics.view" data-page="vehicle_compare" onclick="goPage('vehicle_compare')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="7" width="16" height="10" rx="1"/><path d="M18 11h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-1"/><path d="M8 21v-2"/><path d="M16 21v-2"/></svg>
                Araç karşılaştırma
            </button>
            <button type="button" class="nav-item" data-require-any="reports.view,reports.export" data-page="reports" onclick="goPage('reports')">
                <svg class="nav-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Raporlar
            </button>
        </nav>
        @if(config('app.debug'))
            <div class="sidebar-foot">Geliştirici modu: API <code style="opacity:.85">/api/v1</code></div>
        @endif
    </aside>

    <div class="main-area">
        <header class="topbar">
            <div class="topbar-left">
                <button type="button" class="menu-toggle" onclick="toggleSidebar()" aria-label="Menüyü aç veya kapat">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
                </button>
                <div>
                    <h1 class="topbar-title" id="topbar-title">Ana sayfa</h1>
                    <p class="topbar-sub" id="topbar-sub">Özet ve hızlı durum</p>
                </div>
            </div>
            <div class="topbar-right">
                <div class="topbar-tenant-wrap" id="topbar-tenant-wrap">
                    <div class="field-compact" id="tenant-select-wrap">
                        <label for="sel-tenant">Galeri</label>
                        <select id="sel-tenant" onchange="onTenantChange()" aria-label="Aktif galeri"></select>
                    </div>
                    <div class="tenant-single-pill hidden" id="tenant-single-pill" aria-hidden="true">
                        <span class="tenant-single-lbl">Galeri</span>
                        <strong class="tenant-single-name" id="tenant-single-name">—</strong>
                    </div>
                </div>
                <div class="user-pill">
                    <span class="dot" aria-hidden="true"></span>
                    <span id="user-name">—</span>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" onclick="openAccountDialog()">Hesabım</button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="doLogout()">Çıkış</button>
            </div>
        </header>

        <div class="main-area-body">
        <div id="suspended-tenant-overlay" class="suspended-overlay hidden" aria-hidden="true" role="alertdialog" aria-labelledby="suspended-overlay-title" aria-describedby="suspended-overlay-desc">
            <div class="suspended-overlay__backdrop" aria-hidden="true"></div>
            <div class="suspended-overlay__card">
                <h2 id="suspended-overlay-title" class="suspended-overlay__title">Galeri hesabı askıda</h2>
                <p id="suspended-overlay-desc" class="suspended-overlay__text">Bu galeri platform yöneticisi tarafından geçici olarak askıya alınmıştır. Verilere erişim ve işlem yapma şu an kapalıdır. Ayrıntı için platform yöneticinizle iletişime geçebilirsiniz.</p>
                <button type="button" class="btn btn-primary" onclick="doLogout()">Çıkış yap</button>
            </div>
        </div>

        <main class="content">
            <div id="msg-app" class="msg hidden" role="status"></div>

            <section class="page-section active" id="page-dashboard" aria-labelledby="topbar-title">
                <div class="dash-page">
                    <header class="dash-hero card card--hero">
                        <div class="dash-hero-top">
                            <h1 class="dash-greeting" id="dash-greeting">Merhaba.</h1>
                            <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadDashboard()" title="Yenile" aria-label="Özeti yenile">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                            </button>
                        </div>
                        <div class="dash-month-strip">
                            <button type="button" class="dash-nav-btn" onclick="dashShiftMonth(-1)" aria-label="Önceki ay">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            <span class="dash-month-title" id="dash-month-title">—</span>
                            <button type="button" class="dash-nav-btn" onclick="dashShiftMonth(1)" aria-label="Sonraki ay">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                            <button type="button" class="btn btn-outline btn-sm" onclick="dashResetToCurrentMonth()">Bu ay</button>
                        </div>
                        <input type="hidden" id="dash-from" value="{{ $dashFrom }}">
                        <input type="hidden" id="dash-to" value="{{ $dashTo }}">
                        <p class="dash-period-hint" id="dash-period-label"></p>
                    </header>

                    <div class="dash-kpi-row" id="dash-kpi-row"></div>

                    <div class="card dash-quick">
                        <p class="dash-quick-title">Hızlı işlem</p>
                        <div class="dash-quick-actions">
                            <button type="button" class="dash-action-btn" onclick="openVehicleModal()">
                                <span class="dash-action-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="16" height="10" rx="1"/><path d="M18 11h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-1"/></svg></span>
                                Araç ekle
                            </button>
                            <button type="button" class="dash-action-btn" onclick="openExpenseModal()">
                                <span class="dash-action-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></span>
                                Gider ekle
                            </button>
                            <button type="button" class="dash-action-btn" data-quick-require="treasury.view" onclick="goPage('treasury'); loadTreasury();">
                                <span class="dash-action-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01"/></svg></span>
                                Kasa &amp; banka
                            </button>
                            <button type="button" class="dash-action-btn" onclick="goPage('contacts'); loadContacts();">
                                <span class="dash-action-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></span>
                                Cariler
                            </button>
                        </div>
                    </div>

                    <div class="dash-charts">
                        <div class="card dash-chart-card">
                            <h3 class="dash-chart-title">Aylık net kâr <span class="dash-chart-sub">(son 6 ay)</span></h3>
                            <div id="dash-chart-bars" class="dash-chart-body"></div>
                        </div>
                        <div class="card dash-chart-card">
                            <h3 class="dash-chart-title">Gider dağılımı</h3>
                            <div id="dash-chart-expense" class="dash-chart-body"></div>
                        </div>
                        <div class="card dash-chart-card">
                            <h3 class="dash-chart-title">Satış adedi <span class="dash-chart-sub">(son 6 ay)</span></h3>
                            <div id="dash-chart-sales" class="dash-chart-body"></div>
                        </div>
                    </div>

                    <div class="dash-bottom-grid" id="dash-financial-bottom">
                        <div class="card dash-list-card">
                            <h3 class="dash-chart-title">Borç / alacak</h3>
                            <div id="dash-list-receivable" class="dash-mini-list"></div>
                            <div id="dash-list-payable" class="dash-mini-list dash-mini-list--danger"></div>
                        </div>
                        <div class="card dash-list-card">
                            <h3 class="dash-chart-title">Kasa bakiyeleri</h3>
                            <div id="dash-list-treasury" class="dash-mini-list"></div>
                        </div>
                    </div>

                    <div id="dash-widgets" class="dash-widgets" aria-label="Özet kartları"></div>

                    <details class="dash-advanced card">
                        <summary>Gelişmiş: özel tarih aralığı</summary>
                        <div class="dash-range dash-range--advanced">
                            <div class="field-compact">
                                <label for="dash-from-visible">Başlangıç</label>
                                <input type="date" id="dash-from-visible" value="{{ $dashFrom }}">
                            </div>
                            <div class="field-compact">
                                <label for="dash-to-visible">Bitiş</label>
                                <input type="date" id="dash-to-visible" value="{{ $dashTo }}">
                            </div>
                            <button type="button" class="btn btn-primary btn-sm" onclick="dashApplyCustomRange()">Uygula</button>
                        </div>
                    </details>
                </div>
            </section>

            <section class="page-section" id="page-day_close">
                <div class="card">
                    <h2>Gün sonu</h2>
                    <p class="card-lead">Seçilen güne ait tüm alım, satış, masraf ve kasa hareketleri. Geçmiş günler için tarihi değiştirip görüntüleyebilirsiniz.</p>
                    <div class="toolbar toolbar--split daily-close-toolbar">
                        <div class="daily-close-nav">
                            <button type="button" class="btn btn-ghost btn-sm" onclick="dayCloseShiftDay(-1)" aria-label="Önceki gün">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
                                Önceki
                            </button>
                            <input type="date" id="dc-date" onchange="loadDailyClose()" aria-label="Gün">
                            <button type="button" class="btn btn-ghost btn-sm" onclick="dayCloseShiftDay(1)" aria-label="Sonraki gün">
                                Sonraki
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
                            </button>
                            <button type="button" class="btn btn-ghost btn-sm" onclick="dayCloseToday()">Bugüne dön</button>
                        </div>
                        <div class="toolbar">
                            <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadDailyClose()" title="Yenile" aria-label="Verileri yenile">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                            </button>
                        </div>
                    </div>
                    <div id="dc-summary" class="daily-close-summary"></div>
                </div>

                <div class="card">
                    <h3 class="card-subtitle">Satışlar <span id="dc-count-sales" class="card-subcount"></span></h3>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Saat</th>
                                    <th scope="col">Plaka</th>
                                    <th scope="col">Müşteri</th>
                                    <th scope="col">Ödeme</th>
                                    <th scope="col">Kasa/Banka</th>
                                    <th scope="col" class="num">Tutar</th>
                                </tr>
                            </thead>
                            <tbody id="dc-tb-sales"></tbody>
                        </table>
                    </div>
                </div>

                <div class="card">
                    <h3 class="card-subtitle">Alımlar <span id="dc-count-purchases" class="card-subcount"></span></h3>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Saat</th>
                                    <th scope="col">Plaka</th>
                                    <th scope="col">Fatura No</th>
                                    <th scope="col">Not</th>
                                    <th scope="col" class="num">Tutar</th>
                                </tr>
                            </thead>
                            <tbody id="dc-tb-purchases"></tbody>
                        </table>
                    </div>
                </div>

                <div class="card">
                    <h3 class="card-subtitle">Masraflar <span id="dc-count-expenses" class="card-subcount"></span></h3>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Saat</th>
                                    <th scope="col">Kategori</th>
                                    <th scope="col">Araç</th>
                                    <th scope="col">Açıklama</th>
                                    <th scope="col">Kasa/Banka</th>
                                    <th scope="col" class="num">Tutar</th>
                                </tr>
                            </thead>
                            <tbody id="dc-tb-expenses"></tbody>
                        </table>
                    </div>
                </div>

                <details class="card card--collapsible" id="card-dc-movements">
                    <summary class="card-collapse-head">
                        <span class="card-collapse-title">Kasa &amp; banka hareketleri <span id="dc-count-movements" class="card-subcount"></span></span>
                        <span class="card-collapse-hint muted">Detay için tıklayın</span>
                        <svg class="card-collapse-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                    </summary>
                    <div class="card-collapse-body">
                        <p class="card-lead">Güne ait giriş ve çıkış hareketleri. Satış/alım/masraf kayıtlarıyla otomatik eşleşenler dahildir.</p>
                        <div class="table-wrap">
                            <table class="data">
                                <thead>
                                    <tr>
                                        <th scope="col">Saat</th>
                                        <th scope="col">Hesap</th>
                                        <th scope="col">Yön</th>
                                        <th scope="col">Açıklama</th>
                                        <th scope="col" class="num">Tutar</th>
                                    </tr>
                                </thead>
                                <tbody id="dc-tb-movements"></tbody>
                            </table>
                        </div>
                    </div>
                </details>
            </section>

            <section class="page-section" id="page-vehicles">
                <div class="card">
                    <h2>Araçlar</h2>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadVehicles()" title="Listeyi yenile" aria-label="Araç listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" onclick="openVehicleModal()">Yeni araç</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Plaka</th>
                                    <th scope="col">Durum</th>
                                    <th scope="col" class="num">Alış</th>
                                    <th scope="col" class="num">Satış</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-vehicles"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-vehicle_detail">
                <div class="card">
                    <div class="toolbar vdetail-toolbar">
                        <button type="button" class="btn btn-ghost btn-sm" onclick="goPage('vehicles')" aria-label="Araç listesine dön">← Araçlara dön</button>
                        <div class="vdetail-toolbar-actions" id="vdetail-actions"></div>
                    </div>
                    <div id="vdetail-body">
                        <p class="card-lead" style="padding: var(--space-4) var(--space-5)">Araç seçin…</p>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-vehicle_sales">
                <div class="card">
                    <h2>Araç satışları</h2>
                    <p class="card-lead">Stoktaki araçların satışı burada kayıt altına alınır. Satış iptal edilirse araç otomatik olarak stoğa alınır, varsa ilgili kasa hareketi geri alınır.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadVehicleSales()" title="Listeyi yenile" aria-label="Satış listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" data-require="vehicle_sales.manage" onclick="openVehicleSaleModal()">Yeni satış</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Plaka</th>
                                    <th scope="col">Müşteri</th>
                                    <th scope="col">Fatura No</th>
                                    <th scope="col" class="num">Tutar</th>
                                    <th scope="col">Tarih</th>
                                    <th scope="col">Ödeme</th>
                                    <th scope="col">Kasa/Banka</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-vehicle-sales"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-contacts">
                <div class="card">
                    <h2>Cari hesaplar</h2>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadContacts()" title="Listeyi yenile" aria-label="Cari listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" onclick="openContactModal()">Yeni cari</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ad</th>
                                    <th scope="col">Tip</th>
                                    <th scope="col" class="num">Bakiye</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-contacts"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-treasury">
                <div class="card">
                    <h2>Kasa &amp; banka hesapları</h2>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadTreasury()" title="Listeyi yenile" aria-label="Hesap listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" onclick="openTreasuryAccountModal()">Yeni hesap</button>
                        <button type="button" class="btn btn-ghost btn-sm" onclick="openTreasuryTransferModal()">Transfer</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ad</th>
                                    <th scope="col">Tip</th>
                                    <th scope="col" class="num">Bakiye</th>
                                    <th scope="col">Durum</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-treasury"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-expenses">
                <div class="card">
                    <h2>Masraflar</h2>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadExpenses()" title="Yenile" aria-label="Masrafları yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" onclick="openExpenseModal()">Yeni masraf</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Tarih</th>
                                    <th scope="col" class="num">Tutar</th>
                                    <th scope="col">Açıklama</th>
                                    <th scope="col">Araç</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-expenses"></tbody>
                        </table>
                    </div>
                </div>
                <details class="card card--collapsible" id="card-expense-categories">
                    <summary class="card-collapse-head">
                        <span class="card-collapse-title">Masraf kategorileri</span>
                        <span class="card-collapse-hint muted">Detay için tıklayın</span>
                        <svg class="card-collapse-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                    </summary>
                    <div class="card-collapse-body">
                        <p class="card-lead">Masraflarınızı gruplayan etiketler. Her masraf bir kategoriye bağlıdır.</p>
                        <div class="toolbar">
                            <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadExpenseCategories()" title="Yenile" aria-label="Kategorileri yenile">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                            </button>
                            <button type="button" class="btn btn-primary btn-sm" onclick="openExpCatModal()">Yeni kategori</button>
                        </div>
                        <div class="table-wrap">
                            <table class="data">
                                <thead>
                                    <tr><th scope="col">Ad</th><th scope="col">İşlem</th></tr>
                                </thead>
                                <tbody id="tb-exp-cat"></tbody>
                            </table>
                        </div>
                    </div>
                </details>
            </section>

            <section class="page-section" id="page-instruments">
                <div class="card">
                    <h2>Çek &amp; senet</h2>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadInstruments()" title="Yenile" aria-label="Çek ve senet listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" onclick="openInstrumentModal()">Yeni kayıt</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Yön</th>
                                    <th scope="col">Taraf</th>
                                    <th scope="col" class="num">Tutar</th>
                                    <th scope="col">Vade</th>
                                    <th scope="col">Durum</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-instruments"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-loans">
                <div class="card">
                    <h2>Krediler</h2>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadLoans()" title="Yenile" aria-label="Kredi listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" onclick="openLoanModal()">Yeni kredi</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Kurum</th>
                                    <th scope="col" class="num">Anapara</th>
                                    <th scope="col" class="num">Taksit</th>
                                    <th scope="col">Süre</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-loans"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-employees">
                <div class="card">
                    <h2>Personel</h2>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadEmployees()" title="Yenile" aria-label="Personel listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" onclick="openEmployeeModal()">Yeni personel</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ad</th>
                                    <th scope="col" class="num">Maaş</th>
                                    <th scope="col">İşe giriş</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-employees"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-partners">
                <div class="card">
                    <h2>Ortaklar</h2>
                    <p class="card-lead">Galeri ortaklarını kaydedin. Pay oranı yalnızca <strong>Finansal veriler</strong> yetkisine sahip kullanıcılara gösterilir.</p>
                    <div class="toolbar" id="toolbar-partners">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadPartners()" title="Yenile" aria-label="Ortak listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="btn-partner-new" onclick="openPartnerModal()">Yeni ortak</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ad</th>
                                    <th scope="col">İletişim</th>
                                    <th scope="col" class="num">Pay %</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-partners"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-team">
                <div class="card">
                    <h2>Ekip &amp; yetkiler</h2>
                    <p class="card-lead">Bu galeriye bağlı kullanıcılar ve doğrudan atanmış ek yetkiler. Personel rolü için <strong>Finansal veriler</strong> iznini işaretleyerek kâr, fiyat ve kasa özetlerini açabilirsiniz.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadTeamMembers()" title="Yenile" aria-label="Ekip listesini yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ad</th>
                                    <th scope="col">E-posta</th>
                                    <th scope="col">Roller</th>
                                    <th scope="col">Ek yetkiler</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-team-members"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-activity">
                <div class="card">
                    <h2>Aktivite günlüğü</h2>
                    <p class="card-lead">Sistemde yapılan işlemlerin denetim kaydı. Filtre için eylem kodunu kullanın.</p>
                    <div class="toolbar toolbar--split">
                        <div class="field-compact">
                            <label for="audit-filter-action">Eylem (isteğe bağlı)</label>
                            <input type="text" id="audit-filter-action" placeholder="örn. auth.login" autocomplete="off">
                        </div>
                        <div class="toolbar">
                            <button type="button" class="btn btn-primary btn-sm" onclick="loadAuditLogs(1)">Listele</button>
                            <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadAuditLogs(1)" title="Yenile" aria-label="Listeyi yenile">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                            </button>
                        </div>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Zaman</th>
                                    <th scope="col">Özet</th>
                                    <th scope="col">Eylem</th>
                                    <th scope="col">Kullanıcı</th>
                                    <th scope="col">IP</th>
                                </tr>
                            </thead>
                            <tbody id="tb-audit-logs"></tbody>
                        </table>
                    </div>
                    <div class="toolbar" id="audit-pagination" style="margin-top:1rem"></div>
                </div>
            </section>

            <section class="page-section" id="page-profit_compare">
                <div class="card">
                    <h2>Kâr karşılaştırma</h2>
                    <p class="card-lead">İki dönemin satış kârı, gider ve tahmini netini yan yana görün.</p>
                    <div class="compare-grid">
                        <div class="compare-col">
                            <h3 class="compare-heading">Dönem A</h3>
                            <div class="field-compact"><label for="pc-a-from">Başlangıç</label><input type="date" id="pc-a-from"></div>
                            <div class="field-compact"><label for="pc-a-to">Bitiş</label><input type="date" id="pc-a-to"></div>
                        </div>
                        <div class="compare-col">
                            <h3 class="compare-heading">Dönem B</h3>
                            <div class="field-compact"><label for="pc-b-from">Başlangıç</label><input type="date" id="pc-b-from"></div>
                            <div class="field-compact"><label for="pc-b-to">Bitiş</label><input type="date" id="pc-b-to"></div>
                        </div>
                    </div>
                    <div class="toolbar" style="margin-top:1rem">
                        <button type="button" class="btn btn-primary btn-sm" onclick="runProfitCompare()">Karşılaştır</button>
                    </div>
                    <div id="profit-compare-result" class="compare-result"></div>
                </div>
            </section>

            <section class="page-section" id="page-vehicle_compare">
                <div class="card">
                    <h2>Araç karşılaştırma</h2>
                    <p class="card-lead">Listeden en fazla dört araç seçin; tahmini kâr ve maliyetleri yan yana görün.</p>
                    <div class="compare-vehicle-selects">
                        <div class="field-compact"><label for="vc-1">Araç 1</label><select id="vc-1"><option value="">—</option></select></div>
                        <div class="field-compact"><label for="vc-2">Araç 2</label><select id="vc-2"><option value="">—</option></select></div>
                        <div class="field-compact"><label for="vc-3">Araç 3</label><select id="vc-3"><option value="">—</option></select></div>
                        <div class="field-compact"><label for="vc-4">Araç 4</label><select id="vc-4"><option value="">—</option></select></div>
                    </div>
                    <div class="toolbar" style="margin-top:1rem">
                        <button type="button" class="btn btn-primary btn-sm" onclick="runVehicleCompare()">Karşılaştır</button>
                        <button type="button" class="btn btn-ghost btn-sm" onclick="loadVehicleCompareOptions()">Listeyi yenile</button>
                    </div>
                    <div id="vehicle-compare-result" class="compare-result"></div>
                </div>
            </section>

            <section class="page-section" id="page-reports">
                <div class="card">
                    <h2>Dönem finans raporu</h2>
                    <p class="card-lead">Geçmişe dönük kasa hareketleri, masraflar ve tahmini kâr-zarar. Görüntülemek için <strong>financials.view</strong> ve <strong>reports.view</strong> (veya export) gerekir. PDF için ayrıca <strong>reports.export</strong>.</p>
                    <div class="report-period-toolbar toolbar" style="gap:0.75rem;align-items:flex-end">
                        <div class="field-compact">
                            <label for="fr-period">Dönem</label>
                            <select id="fr-period" onchange="onFinancialReportPeriodChange()" aria-label="Rapor dönemi">
                                <option value="week">Haftalık</option>
                                <option value="month" selected>Aylık</option>
                                <option value="year">Yıllık</option>
                                <option value="custom">Özel tarih</option>
                            </select>
                        </div>
                        <div class="field-compact" id="fr-anchor-wrap">
                            <label for="fr-anchor">Referans tarihi</label>
                            <input type="date" id="fr-anchor" aria-label="Hafta ay veya yıl için referans tarihi">
                        </div>
                        <div class="field-compact hidden" id="fr-from-wrap">
                            <label for="fr-from">Başlangıç</label>
                            <input type="date" id="fr-from" aria-label="Özel dönem başlangıcı">
                        </div>
                        <div class="field-compact hidden" id="fr-to-wrap">
                            <label for="fr-to">Bitiş</label>
                            <input type="date" id="fr-to" aria-label="Özel dönem bitişi">
                        </div>
                        <div class="field-compact">
                            <label for="fr-limit">Liste satırı (ekran)</label>
                            <input type="number" id="fr-limit" value="100" min="1" max="500" aria-label="Tabloda gösterilecek satır sayısı">
                        </div>
                        <button type="button" class="btn btn-primary btn-sm" onclick="loadFinancialReport()">Sorgula</button>
                        <button type="button" class="btn btn-ghost btn-sm hidden" id="fr-btn-pdf" onclick="downloadFinancialPeriodPdf()">PDF indir</button>
                    </div>
                    <div id="fr-summary" class="report-summary-grid" style="margin-top:1rem"></div>
                    <div class="report-tables" style="margin-top:1.25rem">
                        <h3 class="report-subtitle">Kasa / banka hareketleri</h3>
                        <div class="table-wrap">
                            <table class="data">
                                <thead>
                                    <tr>
                                        <th scope="col">Tarih</th>
                                        <th scope="col">Hesap</th>
                                        <th scope="col">Yön</th>
                                        <th scope="col" class="num">Tutar</th>
                                        <th scope="col">Açıklama</th>
                                    </tr>
                                </thead>
                                <tbody id="fr-tb-movements"></tbody>
                            </table>
                        </div>
                        <h3 class="report-subtitle" style="margin-top:1.25rem">Masraflar</h3>
                        <div class="table-wrap">
                            <table class="data">
                                <thead>
                                    <tr>
                                        <th scope="col">Tarih</th>
                                        <th scope="col">Kategori</th>
                                        <th scope="col">Araç</th>
                                        <th scope="col" class="num">Tutar</th>
                                        <th scope="col">Açıklama</th>
                                    </tr>
                                </thead>
                                <tbody id="fr-tb-expenses"></tbody>
                            </table>
                        </div>
                    </div>
                </div>
                <div class="card" style="margin-top:1rem">
                    <h2>Aylık araç kârı (dışa aktarım)</h2>
                    <p class="card-lead">Seçilen ay için satılan araç satırları. <strong>reports.export</strong> ve <strong>financials.view</strong> gerekir.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-primary btn-sm" onclick="downloadReport('pdf')">PDF indir</button>
                        <button type="button" class="btn btn-ghost btn-sm" onclick="downloadReport('xlsx')">Excel indir</button>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-search">
                <div class="card">
                    <h2>Hızlı arama</h2>
                    <p class="card-lead">Araç, cari, personel ve ortaklarda arayın.</p>
                    <div class="toolbar">
                        <input type="text" id="search-input" placeholder="En az 2 karakter yazın…" oninput="onSearchInput(this.value)" style="flex:1;min-width:220px" autofocus>
                    </div>
                    <div id="search-results" style="margin-top:1rem"><p class="card-lead">Aramak için en az 2 karakter yazın.</p></div>
                </div>
            </section>

            <section class="page-section" id="page-upcoming_dues">
                <div class="card">
                    <h2>Yaklaşan işler</h2>
                    <p class="card-lead">Sigorta, kasko, muayene, MTV, kredi taksiti ve çek/senet vadeleri tek listede.</p>
                    <div class="toolbar">
                        <div class="field-compact">
                            <label for="ud-days">Gün aralığı</label>
                            <select id="ud-days" onchange="loadUpcomingDuesPage(parseInt(this.value,10))">
                                <option value="7">7 gün</option>
                                <option value="30" selected>30 gün</option>
                                <option value="60">60 gün</option>
                                <option value="90">90 gün</option>
                            </select>
                        </div>
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadUpcomingDuesPage()" title="Yenile" aria-label="Listeyi yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Tür</th>
                                    <th scope="col">Kayıt</th>
                                    <th scope="col">Vade</th>
                                    <th scope="col" class="num">Tutar</th>
                                </tr>
                            </thead>
                            <tbody id="tb-upcoming-dues"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-digital_wallets">
                <div class="card">
                    <h2>Dijital cüzdan</h2>
                    <p class="card-lead">Müşterilerinizle paylaşabileceğiniz banka/IBAN bilgilerini burada saklayın.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadDigitalWallets()" title="Yenile" aria-label="Listeyi yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="btn-wallet-new" onclick="openDigitalWalletModal()">Cüzdan ekle</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Başlık</th>
                                    <th scope="col">Banka / IBAN</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-digital-wallets"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-recurring">
                <div class="card">
                    <h2>Yenilenen işlemler</h2>
                    <p class="card-lead">Kira gibi düzenli tekrar eden gider/gelirleri veya ileri tarihli tek seferlik işlemleri planlayın.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadRecurringTransactions()" title="Yenile" aria-label="Listeyi yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="btn-recurring-new" onclick="openRecurringModal()">Yeni kayıt</button>
                        <button type="button" class="btn btn-secondary btn-sm" onclick="runDueRecurring()">Vadesi gelenleri şimdi üret</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ad</th>
                                    <th scope="col">Yön / Tutar</th>
                                    <th scope="col">Sıklık</th>
                                    <th scope="col">Sonraki vade</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-recurring"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-budgets">
                <div class="card">
                    <h2>Bütçe planlama</h2>
                    <p class="card-lead">Kategori bazlı gelir/gider bütçeleri oluşturun ve gerçekleşen tutarla karşılaştırın.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadBudgets()" title="Yenile" aria-label="Listeyi yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="btn-budget-new" onclick="openBudgetModal()">Bütçe ekle</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ad</th>
                                    <th scope="col">Tip / Kategori</th>
                                    <th scope="col" class="num">Bütçe</th>
                                    <th scope="col" class="num">Gerçekleşen</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-budgets"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-fixed_assets">
                <div class="card">
                    <h2>Demirbaşlar</h2>
                    <p class="card-lead">Sabit kıymetlerinizi (ekipman, mobilya, cihaz vb.) kaydedin ve değerlerini takip edin.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadFixedAssets()" title="Yenile" aria-label="Listeyi yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="btn-asset-new" onclick="openFixedAssetModal()">Demirbaş ekle</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ad</th>
                                    <th scope="col">Kategori</th>
                                    <th scope="col" class="num">Alış fiyatı</th>
                                    <th scope="col" class="num">Güncel değer</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-fixed-assets"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-products">
                <div class="card">
                    <h2>Ürün yönetimi</h2>
                    <p class="card-lead">Yedek parça/aksesuar gibi araç dışı ürünlerinizi ve stok seviyelerini yönetin.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadProducts()" title="Yenile" aria-label="Listeyi yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="btn-product-new" onclick="openProductModal()">Ürün ekle</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Ürün</th>
                                    <th scope="col">SKU / Kategori</th>
                                    <th scope="col" class="num">Stok</th>
                                    <th scope="col" class="num">Satış fiyatı</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-products"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-quotes">
                <div class="card">
                    <h2>Teklifler</h2>
                    <p class="card-lead">Müşterilerinize göndereceğiniz fiyat tekliflerini kalem kalem hazırlayın.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadQuotes()" title="Yenile" aria-label="Listeyi yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="btn-quote-new" onclick="openQuoteModal()">Teklif oluştur</button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Başlık</th>
                                    <th scope="col">Cari</th>
                                    <th scope="col">Durum</th>
                                    <th scope="col" class="num">Tutar</th>
                                    <th scope="col">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="tb-quotes"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section class="page-section" id="page-exchange_rates">
                <div class="card">
                    <h2>Döviz kurları</h2>
                    <p class="card-lead" id="exchange-rates-updated">TL bazlı güncel kurlar.</p>
                    <div class="toolbar">
                        <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="loadExchangeRates()" title="Yenile" aria-label="Kurları yenile">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                    </div>
                    <div class="table-wrap">
                        <table class="data">
                            <thead>
                                <tr>
                                    <th scope="col">Para birimi</th>
                                    <th scope="col" class="num">1 birim = TL</th>
                                </tr>
                            </thead>
                            <tbody id="tb-exchange-rates"></tbody>
                        </table>
                    </div>
                </div>
            </section>
        </main>
        </div>
    </div>
</div>

<div id="lightbox" class="lightbox" role="dialog" aria-modal="true" aria-hidden="true" aria-label="Fotoğraf görüntüleyici" onclick="closeLightbox()">
    <button type="button" class="lightbox-close" aria-label="Kapat" onclick="event.stopPropagation(); closeLightbox()">×</button>
    <button type="button" class="lightbox-nav lightbox-nav--prev" id="lightbox-prev" aria-label="Önceki" onclick="event.stopPropagation(); lightboxPrev()">‹</button>
    <button type="button" class="lightbox-nav lightbox-nav--next" id="lightbox-next" aria-label="Sonraki" onclick="event.stopPropagation(); lightboxNext()">›</button>
    <div class="lightbox-content" onclick="event.stopPropagation()">
        <img id="lightbox-img" class="lightbox-img" alt="" />
        <div class="lightbox-meta">
            <span class="lightbox-meta-name" id="lightbox-name"></span>
            <span id="lightbox-counter"></span>
        </div>
    </div>
</div>

<div id="modal-root" class="modal-root hidden" aria-hidden="true">
    <div class="modal-backdrop" onclick="requestCloseModal()" aria-hidden="true"></div>
    <div class="modal-dialog" id="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1" onclick="event.stopPropagation()">
        <h2 id="modal-title"></h2>
        <div id="modal-body"></div>
        <div id="modal-foot"></div>
    </div>
</div>

<script src="{{ asset('js/panel-crud.js') }}"></script>
<script src="{{ asset('js/panel-account.js') }}"></script>
</body>
</html>
