<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class VehiclePhoto extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'vehicle_id',
        'disk',
        'path',
        'original_name',
        'mime',
        'size',
        'sort_order',
    ];

    protected $appends = ['url'];

    protected function casts(): array
    {
        return [
            'size' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function getUrlAttribute(): ?string
    {
        if (! $this->path) {
            return null;
        }

        $raw = Storage::disk($this->disk ?? 'public')->url($this->path);
        // APP_URL yerel geliştirmede çoğunlukla `http://localhost` (port/LAN IP yok)
        // olduğundan, URL'yi mevcut HTTP isteğinin şema+host bilgisine göre yeniden
        // yazıyoruz. Böylece web (localhost:8000), mobil (LAN IP) ve prod ortamlarında
        // aynı kayıt farklı istemciler için doğru erişilebilir URL üretir.
        $request = request();
        if (! $request) {
            return $raw;
        }
        $host = $request->getSchemeAndHttpHost();
        if (preg_match('#^https?://#i', (string) $raw)) {
            $parts = parse_url($raw);
            $path = ($parts['path'] ?? '/');
            if (isset($parts['query']) && $parts['query'] !== '') {
                $path .= '?'.$parts['query'];
            }

            return $host.$path;
        }

        return $host.'/'.ltrim((string) $raw, '/');
    }
}
