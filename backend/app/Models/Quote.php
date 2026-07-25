<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Quote extends Model
{
    use BelongsToTenant;

    /** @var list<string> */
    public const STATUSES = ['draft', 'sent', 'accepted', 'rejected'];

    protected $fillable = [
        'tenant_id',
        'contact_id',
        'title',
        'currency',
        'status',
        'notes',
        'total',
    ];

    protected function casts(): array
    {
        return [
            'total' => 'decimal:2',
        ];
    }

    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(QuoteItem::class);
    }

    public function recomputeTotal(): void
    {
        $this->total = $this->items()->get()->sum(fn (QuoteItem $i) => (float) $i->quantity * (float) $i->unit_price);
        $this->save();
    }
}
