<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Facades\Storage;

class Document extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'path',
        'original_name',
        'mime',
        'size_bytes',
        'documentable_type',
        'documentable_id',
    ];

    protected $appends = ['url'];

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
        ];
    }

    public function documentable(): MorphTo
    {
        return $this->morphTo();
    }

    public function getUrlAttribute(): ?string
    {
        if (! $this->path) {
            return null;
        }

        $raw = Storage::disk('public')->url($this->path);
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
