<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class ScheduledReminder extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'reminder_type',
        'channel',
        'remindable_type',
        'remindable_id',
        'due_at',
        'notify_at',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'due_at' => 'datetime',
            'notify_at' => 'datetime',
            'sent_at' => 'datetime',
        ];
    }

    public function remindable(): MorphTo
    {
        return $this->morphTo();
    }
}
