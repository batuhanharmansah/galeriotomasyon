<!doctype html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex, nofollow">
    <meta name="referrer" content="no-referrer">
    <title>{{ $data['vehicle']['plate'] }} — Araç Bilgileri</title>
    <style>
        :root {
            --bg-0: #070b19;
            --bg-1: #0d1426;
            --bg-2: #0f1a33;
            --surface: rgba(18, 26, 50, 0.72);
            --surface-border: rgba(148, 163, 184, 0.14);
            --text: #e2e8f0;
            --text-strong: #f8fafc;
            --muted: #94a3b8;
            --brand: #3b82f6;
            --brand-glow: #60a5fa;
            --success: #34d399;
            --warning: #fbbf24;
            --danger: #f87171;
            --radius-sm: 10px;
            --radius-md: 14px;
            --radius-lg: 22px;
            --space-1: 4px;
            --space-2: 8px;
            --space-3: 12px;
            --space-4: 16px;
            --space-5: 24px;
            --space-6: 32px;
            --space-7: 48px;
        }
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
            color: var(--text);
            background:
                radial-gradient(ellipse 80% 55% at 10% 0%, rgba(59,130,246,0.18), transparent 60%),
                radial-gradient(ellipse 60% 45% at 100% 10%, rgba(139,92,246,0.14), transparent 55%),
                radial-gradient(ellipse 70% 60% at 50% 110%, rgba(16,185,129,0.12), transparent 60%),
                linear-gradient(180deg, var(--bg-0) 0%, var(--bg-1) 45%, var(--bg-0) 100%);
            min-height: 100vh;
            -webkit-font-smoothing: antialiased;
        }
        .wrap { max-width: 1080px; margin: 0 auto; padding: var(--space-6) var(--space-4) var(--space-7); }
        .topbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--space-5); gap: var(--space-4); flex-wrap: wrap; }
        .brand { display: flex; align-items: center; gap: 10px; color: var(--text-strong); font-weight: 600; font-size: 0.95rem; letter-spacing: 0.02em; }
        .brand-dot { width: 10px; height: 10px; background: linear-gradient(135deg, var(--brand), var(--brand-glow)); border-radius: 3px; box-shadow: 0 0 18px rgba(59,130,246,0.6); }
        .note { color: var(--muted); font-size: 0.8rem; }
        .hero {
            display: flex; flex-direction: column; gap: var(--space-3);
            background: var(--surface);
            border: 1px solid var(--surface-border);
            border-radius: var(--radius-lg);
            padding: var(--space-6);
            backdrop-filter: blur(12px);
            box-shadow: 0 20px 60px rgba(2, 6, 23, 0.6);
        }
        .plate {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: clamp(2rem, 5vw, 3.4rem); font-weight: 800; letter-spacing: 0.1em;
            color: var(--text-strong);
            word-break: break-word;
        }
        .hero-meta { display: flex; flex-wrap: wrap; gap: var(--space-3) var(--space-5); color: var(--muted); font-size: 0.95rem; }
        .hero-meta strong { color: var(--text-strong); font-weight: 600; }
        .chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.03em; }
        .chip.ok { background: rgba(52,211,153,0.18); color: #6ee7b7; }
        .chip.warn { background: rgba(245,158,11,0.22); color: #fbbf24; }
        .chip.bad { background: rgba(248,113,113,0.22); color: #fca5a5; }
        .chip.neutral { background: rgba(148,163,184,0.18); color: #cbd5e1; }
        .price-row { display: flex; flex-wrap: wrap; gap: var(--space-4); align-items: baseline; }
        .price-label { color: var(--muted); font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.08em; }
        .price-value { font-size: clamp(1.4rem, 3.4vw, 2rem); font-weight: 700; color: var(--text-strong); font-variant-numeric: tabular-nums; }
        .section { margin-top: var(--space-6); }
        .section-title { display: flex; align-items: center; gap: 10px; margin: 0 0 var(--space-3); color: var(--muted); font-size: 0.76rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
        .section-title::before { content: ''; width: 24px; height: 2px; background: linear-gradient(90deg, var(--brand-glow), transparent); border-radius: 2px; }
        .card {
            background: var(--surface);
            border: 1px solid var(--surface-border);
            border-radius: var(--radius-lg);
            padding: var(--space-5);
            backdrop-filter: blur(12px);
        }
        .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--space-4); }
        .field-label { color: var(--muted); font-size: 0.74rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; }
        .field-value { color: var(--text-strong); margin-top: 4px; font-weight: 600; word-break: break-word; }
        .field-value.dim { color: var(--muted); font-weight: 500; }
        .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: var(--space-3); }
        .thumb { aspect-ratio: 4 / 3; border-radius: var(--radius-md); overflow: hidden; background: var(--bg-1); border: 1px solid var(--surface-border); cursor: zoom-in; position: relative; }
        .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.25s ease; }
        .thumb:hover img { transform: scale(1.04); }
        .empty { text-align: center; padding: var(--space-6); color: var(--muted); font-size: 0.95rem; }
        .footer { text-align: center; margin-top: var(--space-7); color: var(--muted); font-size: 0.8rem; }

        /* Lightbox */
        .lightbox { position: fixed; inset: 0; z-index: 2000; background: rgba(4, 8, 20, 0.94); display: grid; place-items: center; opacity: 0; pointer-events: none; transition: opacity 0.15s ease; }
        .lightbox.is-open { opacity: 1; pointer-events: auto; }
        .lightbox-img { max-width: 92vw; max-height: 88vh; object-fit: contain; display: block; border-radius: var(--radius-md); box-shadow: 0 30px 80px rgba(0,0,0,0.6); background: #000; }
        .lb-btn { position: absolute; border: 0; background: rgba(15,23,42,0.7); color: #fff; border-radius: 999px; cursor: pointer; display: grid; place-items: center; transition: background 0.15s; font-family: inherit; }
        .lb-btn:hover:not([disabled]) { background: rgba(59,130,246,0.9); }
        .lb-close { top: 20px; right: 20px; width: 44px; height: 44px; font-size: 22px; line-height: 1; }
        .lb-nav { top: 50%; transform: translateY(-50%); width: 52px; height: 52px; font-size: 28px; line-height: 1; }
        .lb-prev { left: 16px; } .lb-next { right: 16px; }
        .lb-meta { position: absolute; bottom: 24px; left: 0; right: 0; text-align: center; color: rgba(255,255,255,0.85); font-size: 0.85rem; }
        .lb-name { color: #fff; font-weight: 600; margin-right: 8px; }
        @media (max-width: 640px) {
            .wrap { padding: var(--space-4); }
            .hero { padding: var(--space-4); }
            .lb-nav { width: 42px; height: 42px; font-size: 22px; }
        }
    </style>
</head>
<body>
    @php
        $v = $data['vehicle'];
        $sharedAt = $data['shared_at'] ?? null;
        $photos = $v['photos'] ?? [];
    @endphp

    <div class="wrap">
        <div class="topbar">
            <div class="brand">
                <span class="brand-dot"></span>
                <span>Araç Vitrin</span>
            </div>
            <div class="note">Bu sayfa yalnızca görüntüleme içindir.</div>
        </div>

        <section class="hero">
            <div class="plate">{{ $v['plate'] }}</div>
            <div class="hero-meta">
                @if (!is_null($v['km']))
                    <div><strong>{{ number_format((int) $v['km'], 0, ',', '.') }}</strong> km</div>
                @endif
                @if (!empty($v['vin']))
                    <div>VIN <strong>{{ $v['vin'] }}</strong></div>
                @endif
                @if (!empty($v['status']))
                    @php $status = strtolower((string) $v['status']); @endphp
                    <span class="chip {{ $status === 'sold' ? 'neutral' : ($status === 'reserved' ? 'warn' : 'ok') }}">
                        {{ $status === 'sold' ? 'Satıldı' : ($status === 'reserved' ? 'Rezerve' : 'Stokta') }}
                    </span>
                @endif
            </div>
            @if (!is_null($v['sale_price']))
                <div class="price-row">
                    <span class="price-label">Satış fiyatı</span>
                    <span class="price-value">{{ number_format((float) $v['sale_price'], 2, ',', '.') }} ₺</span>
                </div>
            @endif
        </section>

        <section class="section">
            <h3 class="section-title">Genel Bilgiler</h3>
            <div class="card">
                <div class="grid">
                    <div><div class="field-label">Plaka</div><div class="field-value">{{ $v['plate'] }}</div></div>
                    <div><div class="field-label">VIN</div><div class="field-value {{ empty($v['vin']) ? 'dim' : '' }}">{{ $v['vin'] ?? '—' }}</div></div>
                    <div><div class="field-label">KM</div><div class="field-value {{ is_null($v['km']) ? 'dim' : '' }}">{{ is_null($v['km']) ? '—' : number_format((int) $v['km'], 0, ',', '.').' km' }}</div></div>
                    <div><div class="field-label">Alış (araç yaşı)</div><div class="field-value {{ empty($v['purchased_at']) ? 'dim' : '' }}">{{ empty($v['purchased_at']) ? '—' : \Illuminate\Support\Carbon::parse($v['purchased_at'])->translatedFormat('d M Y') }}</div></div>
                </div>
            </div>
        </section>

        <section class="section">
            <h3 class="section-title">Belgeler & Sigorta</h3>
            <div class="card">
                <div class="grid">
                    <div>
                        <div class="field-label">Muayene Bitişi</div>
                        <div class="field-value {{ empty($v['inspection_valid_until']) ? 'dim' : '' }}">{{ empty($v['inspection_valid_until']) ? '—' : \Illuminate\Support\Carbon::parse($v['inspection_valid_until'])->translatedFormat('d M Y') }}</div>
                    </div>
                    <div>
                        <div class="field-label">Trafik Sigortası Bitişi</div>
                        <div class="field-value {{ empty($v['traffic_insurance_ends_on']) ? 'dim' : '' }}">{{ empty($v['traffic_insurance_ends_on']) ? '—' : \Illuminate\Support\Carbon::parse($v['traffic_insurance_ends_on'])->translatedFormat('d M Y') }}</div>
                    </div>
                    <div>
                        <div class="field-label">Kasko Bitişi</div>
                        <div class="field-value {{ empty($v['casco_ends_on']) ? 'dim' : '' }}">{{ empty($v['casco_ends_on']) ? '—' : \Illuminate\Support\Carbon::parse($v['casco_ends_on'])->translatedFormat('d M Y') }}</div>
                    </div>
                    <div>
                        <div class="field-label">MTV Hatırlatma</div>
                        <div class="field-value {{ empty($v['motor_vehicle_tax_due_on']) ? 'dim' : '' }}">{{ empty($v['motor_vehicle_tax_due_on']) ? '—' : \Illuminate\Support\Carbon::parse($v['motor_vehicle_tax_due_on'])->translatedFormat('d M Y') }}</div>
                    </div>
                </div>
            </div>
        </section>

        <section class="section">
            <h3 class="section-title">Fotoğraflar ({{ count($photos) }})</h3>
            <div class="card">
                @if (count($photos) === 0)
                    <div class="empty">Bu araç için fotoğraf paylaşılmadı.</div>
                @else
                    <div class="gallery">
                        @foreach ($photos as $idx => $p)
                            <div class="thumb" onclick="openLb({{ $idx }})" role="button" tabindex="0"
                                 onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openLb({{ $idx }})}"
                                 aria-label="Fotoğrafı büyüt">
                                <img src="{{ e($p['url']) }}" alt="{{ e($p['original_name'] ?? 'Araç fotoğrafı') }}" loading="lazy">
                            </div>
                        @endforeach
                    </div>
                @endif
            </div>
        </section>

        <div class="footer">
            @if ($sharedAt)
                <div>Paylaşım tarihi: {{ \Illuminate\Support\Carbon::parse($sharedAt)->translatedFormat('d M Y H:i') }}</div>
            @endif
            <div>© {{ now()->year }} — Finansal ve satış detayları gizlidir.</div>
        </div>
    </div>

    <div id="lb" class="lightbox" onclick="closeLb()" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Fotoğraf görüntüleyici">
        <button type="button" class="lb-btn lb-close" onclick="event.stopPropagation(); closeLb()" aria-label="Kapat">×</button>
        <button type="button" class="lb-btn lb-nav lb-prev" id="lb-prev" onclick="event.stopPropagation(); lbPrev()" aria-label="Önceki">‹</button>
        <button type="button" class="lb-btn lb-nav lb-next" id="lb-next" onclick="event.stopPropagation(); lbNext()" aria-label="Sonraki">›</button>
        <div onclick="event.stopPropagation()">
            <img id="lb-img" class="lightbox-img" alt="">
            <div class="lb-meta">
                <span class="lb-name" id="lb-name"></span>
                <span id="lb-counter"></span>
            </div>
        </div>
    </div>

    <script>
        const PHOTOS = @json($photos);
        let lbIndex = 0;

        function openLb(i) {
            if (!PHOTOS.length) return;
            lbIndex = Math.max(0, Math.min(PHOTOS.length - 1, i | 0));
            render();
            const el = document.getElementById('lb');
            el.classList.add('is-open');
            el.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            document.addEventListener('keydown', onKey);
        }
        function closeLb() {
            const el = document.getElementById('lb');
            el.classList.remove('is-open');
            el.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
            document.removeEventListener('keydown', onKey);
        }
        function lbPrev() {
            if (!PHOTOS.length) return;
            lbIndex = (lbIndex - 1 + PHOTOS.length) % PHOTOS.length;
            render();
        }
        function lbNext() {
            if (!PHOTOS.length) return;
            lbIndex = (lbIndex + 1) % PHOTOS.length;
            render();
        }
        function render() {
            const p = PHOTOS[lbIndex];
            if (!p) return;
            document.getElementById('lb-img').src = p.url;
            document.getElementById('lb-img').alt = p.original_name || '';
            document.getElementById('lb-name').textContent = p.original_name || '';
            document.getElementById('lb-counter').textContent = (lbIndex + 1) + ' / ' + PHOTOS.length;
            const multi = PHOTOS.length > 1;
            document.getElementById('lb-prev').style.display = multi ? '' : 'none';
            document.getElementById('lb-next').style.display = multi ? '' : 'none';
        }
        function onKey(e) {
            if (e.key === 'Escape') closeLb();
            else if (e.key === 'ArrowLeft') lbPrev();
            else if (e.key === 'ArrowRight') lbNext();
        }
    </script>
</body>
</html>
