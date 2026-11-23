import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { Vehicle } from '../api';

/** Bottom tab stack — ana navigasyon. */
export type RootTabParamList = {
  Dashboard: undefined;
  DayClose: undefined;
  Vehicles: undefined;
  Contacts: undefined;
  More: undefined;
};

/** Araçlar sekmesi içindeki stack — liste + detay + form. */
export type VehiclesStackParamList = {
  VehiclesList: undefined;
  VehicleDetail: { id: number; plate?: string };
  VehicleForm: { mode: 'create' } | { mode: 'edit'; vehicle: Vehicle };
};

/** Cariler sekmesi içindeki stack — liste + detay. */
export type ContactsStackParamList = {
  ContactsList: undefined;
  ContactDetail: { id: number; name?: string };
};

/** "Daha" altındaki ekranlar — modüllerin geri kalanı. */
export type MoreStackParamList = {
  MoreIndex: undefined;
  VehicleSales: undefined;
  Treasury: undefined;
  TreasuryDetail: { id: number; name?: string };
  Expenses: undefined;
  Instruments: undefined;
  Loans: undefined;
  LoanDetail: { id: number; lenderName?: string };
  Employees: undefined;
  EmployeeDetail: { id: number; name?: string };
  Partners: undefined;
  Activity: undefined;
  Team: undefined;
  Reminders: undefined;
  RecurringTransactions: undefined;
  Helpers: undefined;
  Budgets: undefined;
  FixedAssets: undefined;
  DigitalWallets: undefined;
  ExchangeRates: undefined;
  Products: undefined;
  Quotes: undefined;
  Search: undefined;
  Reports: undefined;
  Analytics: undefined;
  Account: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  MainTabs: undefined;
};

export type TabScreenProps<T extends keyof RootTabParamList> = BottomTabScreenProps<RootTabParamList, T>;
export type MoreScreenProps<T extends keyof MoreStackParamList> = NativeStackScreenProps<MoreStackParamList, T>;
export type VehiclesScreenProps<T extends keyof VehiclesStackParamList> = NativeStackScreenProps<VehiclesStackParamList, T>;
export type ContactsScreenProps<T extends keyof ContactsStackParamList> = NativeStackScreenProps<ContactsStackParamList, T>;
