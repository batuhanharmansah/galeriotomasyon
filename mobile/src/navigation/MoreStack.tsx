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
    </Stack.Navigator>
  );
}
