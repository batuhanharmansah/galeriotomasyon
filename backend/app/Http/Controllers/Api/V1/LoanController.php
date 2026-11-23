<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Loan;
use App\Models\LoanInstallment;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LoanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);

        $q = Loan::query()->withSum('installments as paid_sum', 'paid_amount')->orderByDesc('id');
        if ($search = Pagination::searchTerm($request)) {
            $q->whereRaw(Pagination::likeSql('lender_name'), [Pagination::likePattern($search)]);
        }

        return response()->json(
            $q->paginate(Pagination::perPage($request))
                ->through(function (Loan $loan) use ($canFin) {
                    return self::transformLoanForResponse($loan, $canFin);
                }),
        );
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'lender_name' => ['required', 'string', 'max:255'],
            'principal' => $canFin ? ['required', 'numeric', 'min:0.01'] : ['prohibited'],
            'interest_rate' => ['nullable', 'numeric'],
            'start_date' => ['required', 'date'],
            'term_count' => ['required', 'integer', 'min:1'],
            'installment_amount' => $canFin ? ['required', 'numeric', 'min:0.01'] : ['prohibited'],
            'notes' => ['nullable', 'string'],
        ]);

        $loan = DB::transaction(function () use ($data): Loan {
            $loan = Loan::query()->create($data);
            $start = Carbon::parse($data['start_date'])->startOfDay();
            for ($i = 1; $i <= (int) $data['term_count']; $i++) {
                LoanInstallment::query()->create([
                    'loan_id' => $loan->id,
                    'sequence' => $i,
                    'due_date' => (clone $start)->addMonths($i - 1)->toDateString(),
                    'amount' => $data['installment_amount'],
                ]);
            }

            return $loan;
        });

        AuditLogger::log('loan.created', $loan);

        $loan->load('installments');

        return response()->json(self::transformLoanForResponse($loan, $canFin), 201);
    }

    public function show(Request $request, Loan $loan): JsonResponse
    {
        $loan->load('installments');

        return response()->json(self::transformLoanForResponse($loan, FinancialVisibility::allowed($request)));
    }

    public function update(Request $request, Loan $loan): JsonResponse
    {
        $data = $request->validate([
            'lender_name' => ['sometimes', 'string', 'max:255'],
            'interest_rate' => ['nullable', 'numeric'],
            'notes' => ['nullable', 'string'],
        ]);

        $loan->update($data);
        AuditLogger::log('loan.updated', $loan, $data);

        $fresh = $loan->fresh()->load('installments');

        return response()->json(self::transformLoanForResponse($fresh, FinancialVisibility::allowed($request)));
    }

    public function destroy(Loan $loan): JsonResponse
    {
        AuditLogger::log('loan.deleted', $loan);
        $loan->delete();

        return response()->json(null, 204);
    }

    public function payInstallment(Request $request, LoanInstallment $loanInstallment): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'amount' => $canFin ? ['required', 'numeric', 'min:0.01'] : ['prohibited'],
            'paid_at' => ['required', 'date'],
        ]);

        $loanInstallment->paid_amount = (float) $loanInstallment->paid_amount + (float) $data['amount'];
        if ($loanInstallment->paid_amount >= (float) $loanInstallment->amount) {
            $loanInstallment->paid_at = $data['paid_at'];
        }
        $loanInstallment->save();

        AuditLogger::log('loan.installment_paid', $loanInstallment, $data);

        $fresh = $loanInstallment->fresh();
        if (! $canFin) {
            $fresh->setAttribute('amount', null);
            $fresh->setAttribute('paid_amount', null);
        }

        return response()->json($fresh);
    }

    /**
     * @return array<string, mixed>
     */
    private static function transformLoanForResponse(Loan $loan, bool $canFin): array
    {
        $row = $loan->toArray();
        if ($canFin) {
            return $row;
        }
        $row['principal'] = null;
        $row['installment_amount'] = null;
        $row['paid_sum'] = null;
        if (isset($row['installments']) && is_array($row['installments'])) {
            foreach ($row['installments'] as $i => $ins) {
                $row['installments'][$i]['amount'] = null;
                $row['installments'][$i]['paid_amount'] = null;
            }
        }

        return $row;
    }
}
