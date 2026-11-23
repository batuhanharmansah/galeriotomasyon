<?php

use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\V1\AccountController;
use App\Http\Controllers\Api\V1\Admin\TenantAdminController;
use App\Http\Controllers\Api\V1\AnalyticsController;
use App\Http\Controllers\Api\V1\AuditLogController;
use App\Http\Controllers\Api\V1\Auth\LoginController;
use App\Http\Controllers\Api\V1\Auth\LogoutController;
use App\Http\Controllers\Api\V1\BudgetController;
use App\Http\Controllers\Api\V1\ContactController;
use App\Http\Controllers\Api\V1\DailyCloseController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\DocumentFileController;
use App\Http\Controllers\Api\V1\DigitalWalletController;
use App\Http\Controllers\Api\V1\EmployeeController;
use App\Http\Controllers\Api\V1\ExchangeRateController;
use App\Http\Controllers\Api\V1\FixedAssetController;
use App\Http\Controllers\Api\V1\InstrumentDocumentController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\QuoteController;
use App\Http\Controllers\Api\V1\RecurringTransactionController;
use App\Http\Controllers\Api\V1\SearchController;
use App\Http\Controllers\Api\V1\UpcomingDuesController;
use App\Http\Controllers\Api\V1\VehicleDocumentController;
use App\Http\Controllers\Api\V1\ExpenseController;
use App\Http\Controllers\Api\V1\ExpoPushTokenController;
use App\Http\Controllers\Api\V1\LoanController;
use App\Http\Controllers\Api\V1\NegotiableInstrumentController;
use App\Http\Controllers\Api\V1\PartnerController;
use App\Http\Controllers\Api\V1\PermissionsController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\TenantMemberController;
use App\Http\Controllers\Api\V1\TreasuryAccountController;
use App\Http\Controllers\Api\V1\VehicleController;
use App\Http\Controllers\Api\V1\VehicleMaintenanceController;
use App\Http\Controllers\Api\V1\VehiclePhotoController;
use App\Http\Controllers\Api\V1\VehicleSaleController;
use App\Http\Controllers\Api\V1\VehicleShareController;
use App\Http\Controllers\PublicVehicleShareController;
use App\Http\Controllers\Api\V1\Webhooks\PaymentWebhookController;
use Illuminate\Support\Facades\Route;

// Uptime izleme (kimlik doğrulamasız, yalnızca ok/fail). Canlılık için ayrıca GET /up.
Route::get('/health', HealthController::class)->middleware('throttle:health');

// Belge dosyası: yalnızca imzalı (süreli) bağlantıyla; liste yanıtlarındaki `url` bunu üretir.
Route::get('/v1/documents/{document}/file', DocumentFileController::class)
    ->whereNumber('document')
    ->middleware(['signed', 'throttle:public-share'])
    ->name('documents.file');

Route::get('/public/vehicles/{token}', [PublicVehicleShareController::class, 'showJson'])
    ->where('token', '[A-Za-z0-9]{16,64}')
    ->middleware('throttle:public-share');

Route::prefix('v1')->middleware('throttle:api')->group(function (): void {
    Route::post('/login', LoginController::class)->middleware('throttle:login');
    Route::post('/webhooks/payment', PaymentWebhookController::class)->middleware('throttle:api-write');

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::post('/logout', LogoutController::class);
        Route::get('/me', [ProfileController::class, 'show']);
        // Hesap yaşam döngüsü (kiracı bağlamı gerektirmez): KVKK dışa aktarma, koşul kabulü, hesap silme.
        Route::get('/me/export', [AccountController::class, 'export'])->middleware('throttle:account-sensitive');
        Route::post('/me/accept-terms', [AccountController::class, 'acceptTerms'])->middleware('throttle:account-sensitive');
        Route::post('/me/password', [AccountController::class, 'changePassword'])->middleware('throttle:account-sensitive');
        Route::delete('/me', [AccountController::class, 'destroy'])->middleware('throttle:account-sensitive');
        Route::post('/push-tokens', [ExpoPushTokenController::class, 'store'])->middleware('throttle:api-write');

        Route::middleware(['tenant', 'throttle:api-write'])->group(function (): void {
            Route::get('/permissions', PermissionsController::class);
            Route::get('/dashboard', DashboardController::class)->middleware('permission:dashboard.view');
            Route::get('/search', SearchController::class)->middleware('permission:dashboard.view');
            Route::get('/exchange-rates', ExchangeRateController::class)->middleware('permission:dashboard.view');
            Route::get('/daily-close', DailyCloseController::class)->middleware('permission:dashboard.view');
            Route::get('/upcoming-dues', UpcomingDuesController::class)->middleware('permission:dashboard.view');

            Route::get('/tenant-members', [TenantMemberController::class, 'index'])->middleware('permission:users.manage');
            Route::patch('/tenant-members/{user}', [TenantMemberController::class, 'updateDirectPermissions'])->middleware('permission:users.manage');

            Route::get('/audit-logs', [AuditLogController::class, 'index'])->middleware('permission:audit_logs.view');
            Route::get('/analytics/profit-compare', [AnalyticsController::class, 'profitCompare'])->middleware(['permission:analytics.view', 'permission:financials.view']);
            Route::get('/analytics/vehicle-compare', [AnalyticsController::class, 'vehicleCompare'])->middleware(['permission:analytics.view', 'permission:financials.view']);

            Route::get('/contacts', [ContactController::class, 'index'])->middleware('permission:contacts.view');
            Route::post('/contacts', [ContactController::class, 'store'])->middleware('permission:contacts.manage');
            Route::get('/contacts/{contact}', [ContactController::class, 'show'])->middleware('permission:contacts.view');
            Route::patch('/contacts/{contact}', [ContactController::class, 'update'])->middleware('permission:contacts.manage');
            Route::delete('/contacts/{contact}', [ContactController::class, 'destroy'])->middleware('permission:contacts.manage');
            Route::post('/contacts/{contact}/movements', [ContactController::class, 'storeMovement'])->middleware('permission:contacts.manage');

            Route::get('/partners', [PartnerController::class, 'index'])->middleware('permission:partners.view');
            Route::post('/partners', [PartnerController::class, 'store'])->middleware('permission:partners.manage');
            Route::get('/partners/{partner}', [PartnerController::class, 'show'])->middleware('permission:partners.view');
            Route::patch('/partners/{partner}', [PartnerController::class, 'update'])->middleware('permission:partners.manage');
            Route::delete('/partners/{partner}', [PartnerController::class, 'destroy'])->middleware('permission:partners.manage');

            Route::get('/treasury-accounts', [TreasuryAccountController::class, 'index'])->middleware('permission:treasury.view');
            Route::post('/treasury-accounts', [TreasuryAccountController::class, 'store'])->middleware('permission:treasury.manage');
            Route::get('/treasury-accounts/{treasury_account}', [TreasuryAccountController::class, 'show'])->middleware('permission:treasury.view');
            Route::patch('/treasury-accounts/{treasury_account}', [TreasuryAccountController::class, 'update'])->middleware('permission:treasury.manage');
            Route::delete('/treasury-accounts/{treasury_account}', [TreasuryAccountController::class, 'destroy'])->middleware('permission:treasury.manage');
            Route::post('/treasury-accounts/{treasury_account}/movements', [TreasuryAccountController::class, 'movement'])->middleware('permission:treasury.manage');
            Route::post('/treasury-transfers', [TreasuryAccountController::class, 'transfer'])->middleware('permission:treasury.manage');

            Route::get('/recurring-transactions', [RecurringTransactionController::class, 'index'])->middleware('permission:treasury.view');
            Route::post('/recurring-transactions', [RecurringTransactionController::class, 'store'])->middleware('permission:treasury.manage');
            Route::patch('/recurring-transactions/{recurring_transaction}', [RecurringTransactionController::class, 'update'])->middleware('permission:treasury.manage');
            Route::delete('/recurring-transactions/{recurring_transaction}', [RecurringTransactionController::class, 'destroy'])->middleware('permission:treasury.manage');
            Route::post('/recurring-transactions/run-due', [RecurringTransactionController::class, 'runDue'])->middleware('permission:treasury.manage');

            Route::get('/budgets', [BudgetController::class, 'index'])->middleware('permission:treasury.view');
            Route::post('/budgets', [BudgetController::class, 'store'])->middleware('permission:treasury.manage');
            Route::patch('/budgets/{budget}', [BudgetController::class, 'update'])->middleware('permission:treasury.manage');
            Route::delete('/budgets/{budget}', [BudgetController::class, 'destroy'])->middleware('permission:treasury.manage');

            Route::get('/digital-wallets', [DigitalWalletController::class, 'index'])->middleware('permission:treasury.view');
            Route::post('/digital-wallets', [DigitalWalletController::class, 'store'])->middleware('permission:treasury.manage');
            Route::patch('/digital-wallets/{digital_wallet}', [DigitalWalletController::class, 'update'])->middleware('permission:treasury.manage');
            Route::delete('/digital-wallets/{digital_wallet}', [DigitalWalletController::class, 'destroy'])->middleware('permission:treasury.manage');

            Route::get('/vehicles', [VehicleController::class, 'index'])->middleware('permission:vehicles.view');
            Route::post('/vehicles', [VehicleController::class, 'store'])->middleware('permission:vehicles.manage');
            Route::get('/vehicles/{vehicle}', [VehicleController::class, 'show'])->middleware('permission:vehicles.view');
            Route::patch('/vehicles/{vehicle}', [VehicleController::class, 'update'])->middleware('permission:vehicles.manage');
            Route::delete('/vehicles/{vehicle}', [VehicleController::class, 'destroy'])->middleware('permission:vehicles.manage');
            Route::get('/vehicles/{vehicle}/photos', [VehiclePhotoController::class, 'index'])->middleware('permission:vehicles.view');
            Route::post('/vehicles/{vehicle}/photos', [VehiclePhotoController::class, 'store'])->middleware(['permission:vehicles.manage', 'throttle:uploads']);
            Route::delete('/vehicles/{vehicle}/photos/{photo}', [VehiclePhotoController::class, 'destroy'])->middleware('permission:vehicles.manage');

            Route::get('/vehicles/{vehicle}/documents', [VehicleDocumentController::class, 'index'])->middleware('permission:vehicles.view');
            Route::post('/vehicles/{vehicle}/documents', [VehicleDocumentController::class, 'store'])->middleware(['permission:vehicles.manage', 'throttle:uploads']);
            Route::delete('/vehicles/{vehicle}/documents/{document}', [VehicleDocumentController::class, 'destroy'])->middleware('permission:vehicles.manage');

            Route::get('/vehicles/{vehicle}/maintenance', [VehicleMaintenanceController::class, 'index'])->middleware('permission:vehicles.view');
            Route::post('/vehicles/{vehicle}/maintenance', [VehicleMaintenanceController::class, 'store'])->middleware('permission:vehicles.manage');
            Route::patch('/vehicles/{vehicle}/maintenance/{maintenance}', [VehicleMaintenanceController::class, 'update'])->middleware('permission:vehicles.manage');
            Route::delete('/vehicles/{vehicle}/maintenance/{maintenance}', [VehicleMaintenanceController::class, 'destroy'])->middleware('permission:vehicles.manage');

            Route::get('/vehicles/{vehicle}/share', [VehicleShareController::class, 'show'])->middleware('permission:vehicles.view');
            Route::post('/vehicles/{vehicle}/share', [VehicleShareController::class, 'store'])->middleware('permission:vehicles.manage');
            Route::delete('/vehicles/{vehicle}/share', [VehicleShareController::class, 'destroy'])->middleware('permission:vehicles.manage');

            Route::get('/vehicle-sales', [VehicleSaleController::class, 'index'])->middleware(['permission:vehicle_sales.view', 'permission:financials.view']);
            Route::get('/vehicle-sales/{vehicle_sale}', [VehicleSaleController::class, 'show'])->middleware(['permission:vehicle_sales.view', 'permission:financials.view']);
            Route::post('/vehicle-sales', [VehicleSaleController::class, 'store'])->middleware(['permission:vehicle_sales.manage', 'permission:financials.view']);
            Route::delete('/vehicle-sales/{vehicle_sale}', [VehicleSaleController::class, 'destroy'])->middleware(['permission:vehicle_sales.manage', 'permission:financials.view']);

            Route::get('/expense-categories', [ExpenseController::class, 'categories'])->middleware('permission:expenses.view');
            Route::post('/expense-categories', [ExpenseController::class, 'storeCategory'])->middleware('permission:expenses.manage');
            Route::patch('/expense-categories/{expense_category}', [ExpenseController::class, 'updateCategory'])->middleware('permission:expenses.manage');
            Route::delete('/expense-categories/{expense_category}', [ExpenseController::class, 'destroyCategory'])->middleware('permission:expenses.manage');
            Route::get('/expenses', [ExpenseController::class, 'index'])->middleware('permission:expenses.view');
            Route::post('/expenses', [ExpenseController::class, 'store'])->middleware('permission:expenses.manage');
            Route::get('/expenses/{expense}', [ExpenseController::class, 'show'])->middleware('permission:expenses.view');
            Route::patch('/expenses/{expense}', [ExpenseController::class, 'update'])->middleware('permission:expenses.manage');
            Route::delete('/expenses/{expense}', [ExpenseController::class, 'destroy'])->middleware('permission:expenses.manage');

            Route::get('/instruments', [NegotiableInstrumentController::class, 'index'])->middleware('permission:instruments.view');
            Route::post('/instruments', [NegotiableInstrumentController::class, 'store'])->middleware('permission:instruments.manage');
            Route::get('/instruments/{negotiable_instrument}', [NegotiableInstrumentController::class, 'show'])->middleware('permission:instruments.view');
            Route::patch('/instruments/{negotiable_instrument}', [NegotiableInstrumentController::class, 'update'])->middleware('permission:instruments.manage');
            Route::delete('/instruments/{negotiable_instrument}', [NegotiableInstrumentController::class, 'destroy'])->middleware('permission:instruments.manage');
            Route::get('/instruments/{negotiable_instrument}/documents', [InstrumentDocumentController::class, 'index'])->middleware('permission:instruments.view');
            Route::post('/instruments/{negotiable_instrument}/documents', [InstrumentDocumentController::class, 'store'])->middleware(['permission:instruments.manage', 'throttle:uploads']);
            Route::delete('/instruments/{negotiable_instrument}/documents/{document}', [InstrumentDocumentController::class, 'destroy'])->middleware('permission:instruments.manage');

            Route::get('/loans', [LoanController::class, 'index'])->middleware('permission:loans.view');
            Route::post('/loans', [LoanController::class, 'store'])->middleware('permission:loans.manage');
            Route::get('/loans/{loan}', [LoanController::class, 'show'])->middleware('permission:loans.view');
            Route::patch('/loans/{loan}', [LoanController::class, 'update'])->middleware('permission:loans.manage');
            Route::delete('/loans/{loan}', [LoanController::class, 'destroy'])->middleware('permission:loans.manage');
            Route::post('/loan-installments/{loan_installment}/pay', [LoanController::class, 'payInstallment'])->middleware('permission:loans.manage');

            Route::get('/fixed-assets', [FixedAssetController::class, 'index'])->middleware('permission:fixed_assets.view');
            Route::post('/fixed-assets', [FixedAssetController::class, 'store'])->middleware('permission:fixed_assets.manage');
            Route::patch('/fixed-assets/{fixed_asset}', [FixedAssetController::class, 'update'])->middleware('permission:fixed_assets.manage');
            Route::delete('/fixed-assets/{fixed_asset}', [FixedAssetController::class, 'destroy'])->middleware('permission:fixed_assets.manage');

            Route::get('/products', [ProductController::class, 'index'])->middleware('permission:products.view');
            Route::post('/products', [ProductController::class, 'store'])->middleware('permission:products.manage');
            Route::patch('/products/{product}', [ProductController::class, 'update'])->middleware('permission:products.manage');
            Route::delete('/products/{product}', [ProductController::class, 'destroy'])->middleware('permission:products.manage');
            Route::post('/products/{product}/adjust-stock', [ProductController::class, 'adjustStock'])->middleware('permission:products.manage');

            Route::get('/quotes', [QuoteController::class, 'index'])->middleware('permission:quotes.view');
            Route::post('/quotes', [QuoteController::class, 'store'])->middleware('permission:quotes.manage');
            Route::get('/quotes/{quote}', [QuoteController::class, 'show'])->middleware('permission:quotes.view');
            Route::patch('/quotes/{quote}', [QuoteController::class, 'update'])->middleware('permission:quotes.manage');
            Route::delete('/quotes/{quote}', [QuoteController::class, 'destroy'])->middleware('permission:quotes.manage');

            Route::get('/employees', [EmployeeController::class, 'index'])->middleware('permission:employees.view');
            Route::post('/employees', [EmployeeController::class, 'store'])->middleware('permission:employees.manage');
            Route::get('/employees/{employee}', [EmployeeController::class, 'show'])->middleware('permission:employees.view');
            Route::patch('/employees/{employee}', [EmployeeController::class, 'update'])->middleware('permission:employees.manage');
            Route::delete('/employees/{employee}', [EmployeeController::class, 'destroy'])->middleware('permission:employees.manage');
            Route::post('/employees/{employee}/payroll', [EmployeeController::class, 'storePayroll'])->middleware('permission:employees.manage');
            Route::delete('/employees/{employee}/payroll/{payroll_payment}', [EmployeeController::class, 'destroyPayroll'])->middleware('permission:employees.manage');

            Route::get('/reports/monthly-profit.pdf', [ReportController::class, 'monthlyProfitPdf'])->middleware(['permission:reports.export', 'permission:financials.view']);
            Route::get('/reports/monthly-profit.xlsx', [ReportController::class, 'monthlyProfitExcel'])->middleware(['permission:reports.export', 'permission:financials.view']);
            Route::get('/reports/financial-period', [ReportController::class, 'financialPeriod'])->middleware(['permission:financials.view', 'permission:reports.view|reports.export']);
            Route::get('/reports/financial-period.pdf', [ReportController::class, 'financialPeriodPdf'])->middleware(['permission:financials.view', 'permission:reports.export']);
        });

        Route::middleware('super_admin')->prefix('admin')->group(function (): void {
            Route::get('/stats', [TenantAdminController::class, 'stats']);
            Route::post('/tenants', [TenantAdminController::class, 'store']);
            Route::get('/tenants', [TenantAdminController::class, 'index']);
            Route::post('/tenants/{tenant}/suspend', [TenantAdminController::class, 'suspend']);
            Route::post('/tenants/{tenant}/resume', [TenantAdminController::class, 'resume']);
            Route::patch('/tenants/{tenant}/registration-fee', [TenantAdminController::class, 'updateRegistrationFee']);
            Route::patch('/tenants/{tenant}/subscription', [TenantAdminController::class, 'updateSubscription']);
        });
    });
});
