<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <title>Kâr-Zarar</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #333; padding: 6px; text-align: left; }
        th { background: #f0f0f0; }
    </style>
</head>
<body>
<h2>Aylık araç kârı — {{ $from->format('d.m.Y') }} – {{ $to->format('d.m.Y') }}</h2>
<table>
    <thead>
    <tr>
        <th>Plaka</th>
        <th>Alış</th>
        <th>Satış</th>
        <th>Masraf</th>
        <th>Kâr</th>
    </tr>
    </thead>
    <tbody>
    @foreach($rows as $r)
        <tr>
            <td>{{ $r['plate'] }}</td>
            <td>{{ number_format($r['purchase'], 2, ',', '.') }}</td>
            <td>{{ number_format($r['sale'], 2, ',', '.') }}</td>
            <td>{{ number_format($r['expenses'], 2, ',', '.') }}</td>
            <td>{{ number_format($r['profit'], 2, ',', '.') }}</td>
        </tr>
    @endforeach
    </tbody>
</table>
<p><strong>Araç kârı toplamı:</strong> {{ number_format($rows->sum('profit'), 2, ',', '.') }}</p>
<p><strong>Dönem masrafları:</strong> {{ number_format($expense_total, 2, ',', '.') }}</p>
</body>
</html>
