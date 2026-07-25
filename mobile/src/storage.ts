import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'galeri_token';
const TENANT_KEY = 'galeri_tenant_id';

export async function saveToken(token: string | null): Promise<void> {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function saveTenantId(id: number | null): Promise<void> {
  if (id != null) {
    await AsyncStorage.setItem(TENANT_KEY, String(id));
  } else {
    await AsyncStorage.removeItem(TENANT_KEY);
  }
}

export async function getTenantId(): Promise<number | null> {
  const v = await AsyncStorage.getItem(TENANT_KEY);
  return v ? parseInt(v, 10) : null;
}
