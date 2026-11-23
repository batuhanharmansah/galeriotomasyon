<!doctype html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex, nofollow">
    <title>@yield('title') — {{ config('app.name', 'GaleriERP') }}</title>
    <style>
        /* Token'lar panel.css :root ile aynı isimlerde/değerlerde tutulur (bkz. resources/css/panel.css). */
        :root {
            --page-bg: #0b1020;
            --page-bg-mid: #121a33;
            --card-bg: rgba(255, 255, 255, 0.055);
            --border: rgba(255, 255, 255, 0.12);
            --text: #f1f5ff;
            --muted: #8ea0cf;
            --primary: #6366f1;
            --primary-glow: #a78bfa;
            --warning: #f59e0b;
            --warning-muted: rgba(245, 158, 11, 0.16);
            --radius-md: 12px;
            --radius-lg: 16px;
            --space-2: 0.5rem;
            --space-3: 0.75rem;
            --space-4: 1rem;
            --space-6: 1.5rem;
            --focus-ring: 0 0 0 3px rgb(139 92 246 / 0.4);
            --font-sans: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
        }
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; }
        body {
            font-family: var(--font-sans);
            color: var(--text);
            background: linear-gradient(180deg, var(--page-bg) 0%, var(--page-bg-mid) 100%) fixed;
            line-height: 1.65;
            min-height: 100vh;
        }
        .legal-wrap { max-width: 820px; margin: 0 auto; padding: var(--space-6) var(--space-4) 4rem; }
        .legal-nav { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-bottom: var(--space-6); }
        .legal-nav a {
            color: var(--muted); text-decoration: none; padding: 6px 12px;
            border: 1px solid var(--border); border-radius: 999px; font-size: 0.875rem;
        }
        .legal-nav a:hover, .legal-nav a:focus-visible { color: var(--text); border-color: var(--primary); outline: none; box-shadow: var(--focus-ring); }
        .legal-nav a[aria-current="page"] { color: var(--text); background: var(--primary); border-color: var(--primary); }
        .legal-draft {
            background: var(--warning-muted); border: 1px solid var(--warning); color: var(--text);
            border-radius: var(--radius-md); padding: var(--space-3) var(--space-4); margin-bottom: var(--space-6);
        }
        .legal-draft strong { color: var(--warning); }
        .legal-card {
            background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-lg);
            padding: var(--space-6);
        }
        h1 { font-size: 1.75rem; margin: 0 0 var(--space-2); }
        h2 { font-size: 1.15rem; margin: 1.75rem 0 var(--space-2); color: var(--primary-glow); }
        p, li { color: var(--text); font-size: 0.95rem; }
        ul { padding-left: 1.25rem; }
        .legal-meta { color: var(--muted); font-size: 0.85rem; margin-bottom: var(--space-4); }
        table { width: 100%; border-collapse: collapse; margin: var(--space-3) 0; font-size: 0.9rem; }
        th, td { border: 1px solid var(--border); padding: 8px 10px; text-align: left; vertical-align: top; }
        th { color: var(--muted); font-weight: 600; }
        .placeholder { color: var(--warning); }
        footer { color: var(--muted); font-size: 0.8rem; margin-top: var(--space-6); text-align: center; }
    </style>
</head>
<body>
<main class="legal-wrap">
    <nav class="legal-nav" aria-label="Hukuki sayfalar">
        <a href="{{ url('/gizlilik') }}" @if(request()->is('gizlilik')) aria-current="page" @endif>Gizlilik Politikası</a>
        <a href="{{ url('/kvkk') }}" @if(request()->is('kvkk')) aria-current="page" @endif>KVKK Aydınlatma</a>
        <a href="{{ url('/kullanim-kosullari') }}" @if(request()->is('kullanim-kosullari')) aria-current="page" @endif>Kullanım Koşulları</a>
        <a href="{{ url('/cerez') }}" @if(request()->is('cerez')) aria-current="page" @endif>Çerez Bildirimi</a>
        <a href="{{ url('/') }}">Panele dön</a>
    </nav>

    <div class="legal-draft" role="note">
        <strong>Taslak:</strong> Bu metin <strong>taslaktır</strong>; yayın öncesinde mutlaka bir avukat tarafından
        incelenmeli ve şirket bilgileriyle tamamlanmalıdır. Köşeli parantez içindeki alanlar doldurulmamıştır.
    </div>

    <article class="legal-card">
        <h1>@yield('heading')</h1>
        <p class="legal-meta">
            Sürüm: {{ config('galeri.terms_version') }} · Son güncelleme: {{ config('galeri.legal.last_updated') }}
        </p>
        @yield('content')
    </article>

    <footer>&copy; {{ now()->year }} {{ config('galeri.legal.company_name') }} · {{ config('app.name', 'GaleriERP') }}</footer>
</main>
</body>
</html>
