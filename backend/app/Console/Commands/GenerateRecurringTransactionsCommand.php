<?php

namespace App\Console\Commands;

use App\Services\RecurringTransactionRunner;
use Illuminate\Console\Command;

class GenerateRecurringTransactionsCommand extends Command
{
    protected $signature = 'galeri:generate-recurring-transactions';

    protected $description = 'Vadesi gelen yenilenen/ileri tarihli işlemler için kasa hareketi üretir.';

    public function handle(): int
    {
        $count = RecurringTransactionRunner::runDue();
        $this->info("Üretilen işlem: {$count}");

        return self::SUCCESS;
    }
}
