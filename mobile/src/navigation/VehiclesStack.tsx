import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { palette } from '../theme';
import { VehiclesScreen } from '../screens/VehiclesScreen';
import { VehicleDetailScreen } from '../screens/VehicleDetailScreen';
import { VehicleFormScreen } from '../screens/VehicleFormScreen';
import type { VehiclesStackParamList } from './types';

const Stack = createNativeStackNavigator<VehiclesStackParamList>();

export function VehiclesStack() {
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
      <Stack.Screen
        name="VehiclesList"
        component={VehiclesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="VehicleDetail"
        component={VehicleDetailScreen}
        options={({ route }) => ({ title: route.params?.plate ?? 'Araç detayı' })}
      />
      <Stack.Screen
        name="VehicleForm"
        component={VehicleFormScreen}
        options={({ route }) => ({ title: route.params?.mode === 'edit' ? 'Aracı düzenle' : 'Araç ekle' })}
      />
    </Stack.Navigator>
  );
}
