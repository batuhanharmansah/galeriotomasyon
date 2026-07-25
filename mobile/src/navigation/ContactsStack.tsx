import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { palette } from '../theme';
import { ContactsScreen } from '../screens/ContactsScreen';
import { ContactDetailScreen } from '../screens/ContactDetailScreen';
import type { ContactsStackParamList } from './types';

const Stack = createNativeStackNavigator<ContactsStackParamList>();

export function ContactsStack() {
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
      <Stack.Screen name="ContactsList" component={ContactsScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="ContactDetail"
        component={ContactDetailScreen}
        options={({ route }) => ({ title: route.params?.name ?? 'Cari detayı' })}
      />
    </Stack.Navigator>
  );
}
