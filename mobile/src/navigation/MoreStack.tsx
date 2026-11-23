import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { palette } from '../theme';
import { MoreIndexScreen } from '../screens/MoreIndexScreen';
import { VehicleSalesScreen } from '../screens/VehicleSalesScreen';
import { TreasuryScreen } from '../screens/TreasuryScreen';
import { TreasuryDetailScreen } from '../screens/TreasuryDetailScreen';
import { ExpensesScreen } from '../screens/ExpensesScreen';
import { InstrumentsScreen } from '../screens/InstrumentsScreen';
import { LoansScreen } from '../screens/LoansScreen';
import { LoanDetailScreen } from '../screens/LoanDetailScreen';
import { EmployeesScreen } from '../screens/EmployeesScreen';
import { EmployeeDetailScreen } from '../screens/EmployeeDetailScreen';
import { PartnersScreen } from '../screens/PartnersScreen';
import { ActivityScreen } from '../screens/ActivityScreen';
import { TeamScreen } from '../screens/TeamScreen';
import { RemindersScreen } from '../screens/RemindersScreen';
import { RecurringTransactionsScreen } from '../screens/RecurringTransactionsScreen';
import { HelpersScreen } from '../screens/HelpersScreen';
import { BudgetsScreen } from '../screens/BudgetsScreen';
import { FixedAssetsScreen } from '../screens/FixedAssetsScreen';
import { DigitalWalletsScreen } from '../screens/DigitalWalletsScreen';
import { ExchangeRatesScreen } from '../screens/ExchangeRatesScreen';
import { ProductsScreen } from '../screens/ProductsScreen';
import { QuotesScreen } from '../screens/QuotesScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { AccountScreen } from '../screens/AccountScreen';
import type { MoreStackParamList } from './types';

const Stack = createNativeStackNavigator<MoreStackParamList>();

export function MoreStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: palette.bgDeep },
        headerTitleStyle: { color: palette.textStrong, fontWeight: '700' },
        headerTintColor: palette.textStrong,
        contentStyle: { backgroundColor: 'transparent' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="MoreIndex" component={MoreIndexScreen} options={{ title: 'Daha' }} />
      <Stack.Screen name="VehicleSales" component={VehicleSalesScreen} options={{ title: 'Araç satışları' }} />
      <Stack.Screen name="Treasury" component={TreasuryScreen} options={{ title: 'Kasa & banka' }} />
      <Stack.Screen
        name="TreasuryDetail"
        component={TreasuryDetailScreen}
        options={({ route }) => ({ title: route.params?.name ?? 'Hesap detayı' })}
      />
      <Stack.Screen name="Expenses" component={ExpensesScreen} options={{ title: 'Masraflar' }} />
      <Stack.Screen name="Instruments" component={InstrumentsScreen} options={{ title: 'Çek & senet' }} />
      <Stack.Screen name="Loans" component={LoansScreen} options={{ title: 'Krediler' }} />
      <Stack.Screen
        name="LoanDetail"
        component={LoanDetailScreen}
        options={({ route }) => ({ title: route.params?.lenderName ?? 'Kredi detayı' })}
      />
      <Stack.Screen name="Employees" component={EmployeesScreen} options={{ title: 'Personel' }} />
      <Stack.Screen
        name="EmployeeDetail"
        component={EmployeeDetailScreen}
        options={({ route }) => ({ title: route.params?.name ?? 'Personel detayı' })}
      />
      <Stack.Screen name="Partners" component={PartnersScreen} options={{ title: 'Ortaklar' }} />
      <Stack.Screen name="Reminders" component={RemindersScreen} options={{ title: 'Yaklaşan işler' }} />
      <Stack.Screen name="Activity" component={ActivityScreen} options={{ title: 'Aktivite günlüğü' }} />
      <Stack.Screen name="Team" component={TeamScreen} options={{ title: 'Ekip & yetkiler' }} />
      <Stack.Screen name="RecurringTransactions" component={RecurringTransactionsScreen} options={{ title: 'Yenilenen işlemler' }} />
      <Stack.Screen name="Helpers" component={HelpersScreen} options={{ title: 'Yardımcı araçlar' }} />
      <Stack.Screen name="Budgets" component={BudgetsScreen} options={{ title: 'Bütçe planlama' }} />
      <Stack.Screen name="FixedAssets" component={FixedAssetsScreen} options={{ title: 'Demirbaşlar' }} />
      <Stack.Screen name="DigitalWallets" component={DigitalWalletsScreen} options={{ title: 'Dijital cüzdan' }} />
      <Stack.Screen name="ExchangeRates" component={ExchangeRatesScreen} options={{ title: 'Döviz kurları' }} />
      <Stack.Screen name="Products" component={ProductsScreen} options={{ title: 'Ürün yönetimi' }} />
      <Stack.Screen name="Quotes" component={QuotesScreen} options={{ title: 'Teklifler' }} />
      <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Hızlı arama' }} />
      <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: 'Raporlar' }} />
      <Stack.Screen name="Analytics" component={AnalyticsScreen} options={{ title: 'Analiz & kıyaslama' }} />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: 'Hesap & gizlilik' }} />
    </Stack.Navigator>
  );
}
