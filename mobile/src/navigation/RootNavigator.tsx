import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { AuthScreen } from '../screens/AuthScreen';
import { TermsGateScreen } from '../screens/TermsGateScreen';
import { ConnectionErrorScreen } from '../screens/ConnectionErrorScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DayCloseScreen } from '../screens/DayCloseScreen';
import { GradientBackground } from '../components/GradientBackground';
import { palette } from '../theme';
import { MoreStack } from './MoreStack';
import { VehiclesStack } from './VehiclesStack';
import { ContactsStack } from './ContactsStack';
import type { RootTabParamList } from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();

const navTheme: Theme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    background: 'transparent',
    card: palette.bgDeep,
    text: palette.textStrong,
    border: palette.surfaceBorder,
    primary: palette.brandGlow,
    notification: palette.danger,
  },
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: palette.textStrong,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: 'rgba(11,16,32,0.94)',
          borderTopColor: palette.surfaceBorder,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 74,
          paddingTop: 8,
          paddingBottom: 16,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarIcon: ({ color, size, focused }) => {
          const map: Record<keyof RootTabParamList, keyof typeof Ionicons.glyphMap> = {
            Dashboard: focused ? 'home' : 'home-outline',
            DayClose: focused ? 'calendar' : 'calendar-outline',
            Vehicles: focused ? 'car-sport' : 'car-sport-outline',
            Contacts: focused ? 'people' : 'people-outline',
            More: focused ? 'grid' : 'grid-outline',
          };
          return <Ionicons name={map[route.name]} size={size - 2} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Ana sayfa' }} />
      <Tab.Screen name="DayClose" component={DayCloseScreen} options={{ title: 'Gün sonu' }} />
      <Tab.Screen name="Vehicles" component={VehiclesStack} options={{ title: 'Araçlar' }} />
      <Tab.Screen name="Contacts" component={ContactsStack} options={{ title: 'Cariler' }} />
      <Tab.Screen name="More" component={MoreStack} options={{ title: 'Daha' }} />
    </Tab.Navigator>
  );
}

function SplashView() {
  return (
    <GradientBackground>
      <View style={styles.splash}>
        <ActivityIndicator color={palette.brandGlow} size="large" />
      </View>
    </GradientBackground>
  );
}

export function RootNavigator() {
  const { ready, token, tenantId, terms, bootError } = useAuth();
  if (!ready) return <SplashView />;
  // Açılışta oturum ağ/sunucu hatası yüzünden doğrulanamadı: oturumu koru, tekrar dene sun.
  if (bootError && !token) return <ConnectionErrorScreen />;
  // İlk giriş (veya güncellenen koşullar): kabul edilmeden ana uygulamaya geçilmez.
  if (token && tenantId && terms?.requires_acceptance) return <TermsGateScreen />;
  return (
    <NavigationContainer theme={navTheme}>
      {token && tenantId ? <MainTabs /> : <AuthScreen />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
