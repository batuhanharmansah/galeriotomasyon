<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Facades\URL;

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

    /**
     * Belge dosyası herkese açık değildir; 2 saat geçerli imzalı bağlantı döner
     * (web `<a href>` ve mobil `Linking.openURL` token göndermeden açabilir).
     */
    public function getUrlAttribute(): ?string
    {
        if (! $this->path || ! $this->exists) {
            return null;
        }

        return URL::temporarySignedRoute('documents.file', now()->addHours(2), ['document' => $this->id]);
    }
}
