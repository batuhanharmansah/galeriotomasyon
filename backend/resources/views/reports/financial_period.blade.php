<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <title>Dönem finans özeti</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #111; }
        h1 { font-size: 16px; margin-bottom: 4px; }
        .muted { color: #555; font-size: 10px; margin-bottom: 16px; }
        h2 { font-size: 13px; margin: 18px 0 8px; border-bottom: 1px solid #333; padding-bottom: 4px; }
        .summary { width: 100%; border-collapse: collapse; margin: 8px 0 16px; }
        .summary td, .summary th { border: 1px solid #333; padding: 6px 8px; text-align: left; }
        .summary th { background: #f0f0f0; width: 42%; }
        .num { text-align: right; font-variant-numeric: tabular-nums; }
        table.data { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10px; }
        table.data th, table.data td { border: 1px solid #333; padding: 4px 5px; text-align: left; vertical-align: top; }
        table.data th { background: #f5f5f5; }
        .foot { margin-top: 14px; font-size: 10px; color: #444; }
    </style>
</head>
<body>
<h1>Dönem finans özeti</h1>
<p class="muted">{{ $from->format('d.m.Y H:i') }} – {{ $to->format('d.m.Y H:i') }}
    @if(!empty($period_label))
        &nbsp;|&nbsp; {{ $period_label }}
    @endif
</p>

<h2>Özet</h2>
<table class="summary">
    <tr><th>Kasa / banka — giriş (toplam)</th><td class="num">{{ number_format($data['treasury']['cash_in'], 2, ',', '.') }} ₺</td></tr>
    <tr><th>Kasa / banka — çıkış (toplam)</th><td class="num">{{ number_format($data['treasury']['cash_out'], 2, ',', '.') }} ₺</td></tr>
    <tr><th>Kasa hareketi net (giriş − çıkış)</th><td class="num">{{ number_format($data['treasury']['net_cash_movement'], 2, ',', '.') }} ₺</td></tr>
    <tr><th>Satılan araç (adet)</th><td class="num">{{ $data['vehicle_sales']['sold_count'] }}</td></tr>
    <tr><th>Araç satışlarından brüt kâr (tahmini)</th><td class="num">{{ number_format($data['vehicle_sales']['profit_from_sales'], 2, ',', '.') }} ₺</td></tr>
    <tr><th>Dönem masrafları (toplam)</th><td class="num">{{ number_format($data['expenses']['total'], 2, ',', '.') }} ₺</td></tr>
    <tr><th>Net işletme sonucu (araç kârı − masraf)</th><td class="num"><strong>{{ number_format($data['profit_loss']['net_operating_estimate'], 2, ',', '.') }} ₺</strong></td></tr>
</table>

<h2>Kasa / banka hareketleri (ilk {{ count($data['treasury_movements']) }} kayıt)</h2>
<table class="data">
    <thead>
    <tr>
        <th>Tarih</th>
        <th>Hesap</th>
        <th>Yön</th>
        <th class="num">Tutar</th>
        <th>Açıklama</th>
    </tr>
    </thead>
    <tbody>
    @forelse($data['treasury_movements'] as $m)
        <tr>
            <td>{{ \Carbon\Carbon::parse($m['occurred_at'])->timezone(config('app.timezone'))->format('d.m.Y H:i') }}</td>
            <td>{{ $m['account_name'] ?? '—' }}</td>
            <td>{{ $m['direction'] === 'in' ? 'Giriş' : ($m['direction'] === 'out' ? 'Çıkış' : $m['direction']) }}</td>
            <td class="num">{{ number_format($m['amount'], 2, ',', '.') }}</td>
            <td>{{ $m['description'] ?? '—' }}</td>
        </tr>
    @empty
        <tr><td colspan="5">Bu dönemde kasa hareketi yok.</td></tr>
    @endforelse
    </tbody>
</table>

<h2>Masraf kayıtları (ilk {{ count($data['expense_lines']) }} kayıt)</h2>
<table class="data">
    <thead>
    <tr>
        <th>Tarih</th>
        <th>Kategori</th>
        <th>Araç</th>
        <th class="num">Tutar</th>
        <th>Açıklama</th>
    </tr>
    </thead>
    <tbody>
    @forelse($data['expense_lines'] as $e)
        <tr>
            <td>{{ \Carbon\Carbon::parse($e['occurred_at'])->timezone(config('app.timezone'))->format('d.m.Y H:i') }}</td>
            <td>{{ $e['category_name'] ?? '—' }}</td>
            <td>{{ $e['vehicle_plate'] ?? '—' }}</td>
            <td class="num">{{ number_format($e['amount'], 2, ',', '.') }}</td>
            <td>{{ $e['description'] ?? '—' }}</td>
        </tr>
    @empty
        <tr><td colspan="5">Bu dönemde masraf kaydı yok.</td></tr>
    @endforelse
    </tbody>
</table>

<p class="foot">
    Toplam kasa hareketi: {{ $data['treasury']['movement_count'] }} satır (PDF’te en fazla {{ count($data['treasury_movements']) }} listelenir).
    Toplam masraf satırı: {{ $data['expenses']['line_count'] }} (PDF’te en fazla {{ count($data['expense_lines']) }} listelenir).
    Net işletme sonucu, satılan araçların tahmini kârı ile masrafların farkıdır; kasa bakiyesi ile birebir örtüşmeyebilir.
</p>
</body>
</html>
