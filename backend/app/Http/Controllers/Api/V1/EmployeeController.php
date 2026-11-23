<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\PayrollPayment;
use App\Services\AuditLogger;
use App\Support\FinancialVisibility;
use App\Support\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmployeeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);

        $q = Employee::query()->orderBy('name')->orderBy('id');
        if ($search = Pagination::searchTerm($request)) {
            $like = Pagination::likePattern($search);
            $q->where(function ($qq) use ($like): void {
                $qq->whereRaw(Pagination::likeSql('name'), [$like])
                    ->orWhereRaw(Pagination::likeSql('title'), [$like])
                    ->orWhereRaw(Pagination::likeSql('department'), [$like])
                    ->orWhereRaw(Pagination::likeSql('phone'), [$like]);
            });
        }

        return response()->json($q->paginate(Pagination::perPage($request))->through(function (Employee $e) use ($canFin) {
            if ($canFin) {
                return $e;
            }

            return array_merge($e->toArray(), ['salary_amount' => null, 'opening_balance' => null]);
        }));
    }

    public function store(Request $request): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'tc_no' => ['nullable', 'string', 'max:11'],
            'title' => ['nullable', 'string', 'max:128'],
            'department' => ['nullable', 'string', 'max:128'],
            'phone' => ['nullable', 'string', 'max:64'],
            'email' => ['nullable', 'email', 'max:255'],
            'hire_date' => ['nullable', 'date'],
            'salary_amount' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'iban' => ['nullable', 'string', 'max:34'],
            'payment_cycle' => ['nullable', 'integer', 'min:1', 'max:31'],
            'payment_period' => ['nullable', 'in:day,week,month,year'],
            'opening_balance' => $canFin ? ['nullable', 'numeric'] : ['prohibited'],
            'notes' => ['nullable', 'string'],
        ]);

        $employee = Employee::query()->create($data);
        AuditLogger::log('employee.created', $employee);

        if (! $canFin) {
            $employee->setAttribute('salary_amount', null);
            $employee->setAttribute('opening_balance', null);
        }

        return response()->json($employee, 201);
    }

    public function show(Request $request, Employee $employee): JsonResponse
    {
        $employee->load('payrollPayments');
        if (! FinancialVisibility::allowed($request)) {
            $employee->setAttribute('salary_amount', null);
            $employee->setAttribute('opening_balance', null);
            $employee->payrollPayments->each(function (PayrollPayment $p): void {
                $p->setAttribute('amount', null);
            });
        }

        return response()->json($employee);
    }

    public function update(Request $request, Employee $employee): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'tc_no' => ['nullable', 'string', 'max:11'],
            'title' => ['nullable', 'string', 'max:128'],
            'department' => ['nullable', 'string', 'max:128'],
            'phone' => ['nullable', 'string', 'max:64'],
            'email' => ['nullable', 'email', 'max:255'],
            'hire_date' => ['nullable', 'date'],
            'salary_amount' => $canFin ? ['nullable', 'numeric', 'min:0'] : ['prohibited'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'iban' => ['nullable', 'string', 'max:34'],
            'payment_cycle' => ['nullable', 'integer', 'min:1', 'max:31'],
            'payment_period' => ['nullable', 'in:day,week,month,year'],
            'opening_balance' => $canFin ? ['nullable', 'numeric'] : ['prohibited'],
            'notes' => ['nullable', 'string'],
        ]);

        $employee->update($data);
        AuditLogger::log('employee.updated', $employee, $data);

        $fresh = $employee->fresh();
        if (! FinancialVisibility::allowed($request)) {
            $fresh->setAttribute('salary_amount', null);
        }

        return response()->json($fresh);
    }

    public function destroy(Employee $employee): JsonResponse
    {
        AuditLogger::log('employee.deleted', $employee);
        $employee->delete();

        return response()->json(null, 204);
    }

    public function storePayroll(Request $request, Employee $employee): JsonResponse
    {
        $canFin = FinancialVisibility::allowed($request);
        $data = $request->validate([
            'amount' => $canFin ? ['required', 'numeric', 'min:0.01'] : ['prohibited'],
            'paid_at' => ['required', 'date'],
            'period_label' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string'],
        ]);

        $payment = $employee->payrollPayments()->create($data);
        AuditLogger::log('payroll.created', $payment);

        return response()->json($payment, 201);
    }

    public function destroyPayroll(Request $request, Employee $employee, PayrollPayment $payrollPayment): JsonResponse
    {
        abort_unless(FinancialVisibility::allowed($request), 403);
        abort_unless($payrollPayment->employee_id === $employee->id, 404);
        AuditLogger::log('payroll.deleted', $payrollPayment);
        $payrollPayment->delete();

        return response()->json(null, 204);
    }
}
