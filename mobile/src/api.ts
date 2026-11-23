import { API_BASE_URL, CONFIG_ERROR } from './config';
import { ApiError, NETWORK_ERROR_MESSAGE, SERVER_ERROR_MESSAGE, TIMEOUT_ERROR_MESSAGE } from './errors';

export type Tenant = { id: number; name: string; slug: string; pivot?: { title?: string } };

export type User = {
  id: number;
  name: string;
  email: string;
  is_super_admin?: boolean;
};

/** Kullanım Koşulları / KVKK metni kabul durumu (backend `User::termsStatus()`). */
export type TermsStatus = {
  current_version: string;
  accepted_version: string | null;
  accepted_at: string | null;
  requires_acceptance: boolean;
};

export type AuthResponse = {
  token: string;
  user: User;
  tenants: Tenant[];
  terms?: TermsStatus;
};

/**
 * Laravel paginator JSON. `response()->json($paginator)` alan adlarını üst düzeyde döner
 * (current_page, last_page, total, next_page_url…); resource koleksiyonlarında ise `meta` altında gelir.
 * Her iki biçimi de destekliyoruz.
 */
export type Paginated<T> = {
  data: T[];
  current_page?: number;
  last_page?: number;
  per_page?: number;
  total?: number;
  next_page_url?: string | null;
  meta?: { current_page?: number; last_page?: number; per_page?: number; total?: number };
  links?: unknown;
};

/** Sunucu varsayılanı 25, üst sınır 100 (backend `App\Support\Pagination`). */
export const DEFAULT_PER_PAGE = 25;
export const MAX_PER_PAGE = 100;

export type ListParams = {
  page?: number;
  perPage?: number;
  /** Sunucu tarafı arama (`?q=`). */
  q?: string;
  /** Uç noktaya özgü ek filtreler (örn. status, type). Boş/undefined değerler atlanır. */
  filters?: Record<string, string | number | boolean | null | undefined>;
};

export function buildListQuery(params: ListParams = {}): string {
  const qs = new URLSearchParams();
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.perPage) qs.set('per_page', String(Math.min(MAX_PER_PAGE, Math.max(1, Math.trunc(params.perPage)))));
  const q = params.q?.trim();
  if (q) qs.set('q', q);
  for (const [key, value] of Object.entries(params.filters ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    qs.set(key, String(value));
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export function paginationMeta<T>(res: Paginated<T>): { currentPage: number; lastPage: number; total: number | null } {
  const currentPage = res.current_page ?? res.meta?.current_page ?? 1;
  const lastPage = res.last_page ?? res.meta?.last_page ?? currentPage;
  const total = res.total ?? res.meta?.total ?? null;
  return { currentPage, lastPage, total };
}

/** Zaman aşımı süreleri (ms). Dosya yükleme (FormData) daha uzun sürebilir. */
const REQUEST_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 120_000;

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Oturum açıkken herhangi bir uç 401 dönerse (token iptal/süresi dolmuş) çağrılır.
 * AuthContext burada yerel oturumu temizleyip girişe yönlendirir.
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

function extractErrorMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object') {
    const body = data as { message?: unknown; errors?: unknown };
    if (body.errors && typeof body.errors === 'object') {
      const first = Object.values(body.errors as Record<string, unknown>).flat()[0];
      if (typeof first === 'string' && first) return first;
    }
    if (typeof body.message === 'string' && body.message) return body.message;
  }
  return `Hata (${status})`;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null; tenantId?: number | null } = {},
): Promise<T> {
  if (CONFIG_ERROR) {
    throw new ApiError('http', CONFIG_ERROR);
  }

  const { token, tenantId, headers: hdrs, ...rest } = options;
  const headers = new Headers(hdrs);
  headers.set('Accept', 'application/json');
  if (!headers.has('Content-Type') && rest.body && typeof rest.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (tenantId) {
    headers.set('X-Tenant-Id', String(tenantId));
  }

  const controller = new AbortController();
  const timeoutMs = typeof FormData !== 'undefined' && rest.body instanceof FormData ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  let text: string;
  try {
    res = await fetch(`${API_BASE_URL}/api${path}`, { signal: controller.signal, ...rest, headers });
    text = await res.text();
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new ApiError('timeout', TIMEOUT_ERROR_MESSAGE);
    }
    if (__DEV__) {
      console.warn(`[GaleriERP] Sunucuya ulaşılamıyor (${API_BASE_URL}). Backend çalışıyor mu? Telefon ve PC aynı Wi‑Fi'de mi?`, e);
    }
    throw new ApiError('network', NETWORK_ERROR_MESSAGE);
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    if (res.status === 401 && token) {
      unauthorizedHandler?.();
      throw new ApiError('unauthorized', extractErrorMessage(data, res.status), 401);
    }
    if (res.status >= 500) {
      throw new ApiError('server', SERVER_ERROR_MESSAGE, res.status);
    }
    throw new ApiError('http', extractErrorMessage(data, res.status), res.status);
  }
  return data as T;
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export async function loginRequest(email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/v1/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchMe(token: string): Promise<{ user: User; tenants: Tenant[]; terms?: TermsStatus }> {
  return apiFetch<{ user: User; tenants: Tenant[]; terms?: TermsStatus }>('/v1/me', { token });
}

export async function fetchPermissions(token: string, tenantId: number | null): Promise<string[]> {
  const data = await apiFetch<{ permissions: string[] } | string[]>('/v1/permissions', { token, tenantId });
  if (Array.isArray(data)) return data;
  return data?.permissions ?? [];
}

/* ------------------------------------------------------------------ */
/* Dashboard & Daily Close                                             */
/* ------------------------------------------------------------------ */

export type RecentTreasuryMovement = {
  id: number;
  occurred_at: string;
  direction: 'in' | 'out';
  amount: number | null;
  description?: string | null;
  account_name?: string | null;
};

export type DashboardSummary = {
  range: { from: string; to: string };
  profit_from_sold_vehicles?: number | null;
  expense_total?: number | null;
  net_estimate?: number | null;
  treasury_total_balance?: number | null;
  contacts_receivable_total?: number | null;
  contacts_payable_total?: number | null;
  vehicles_in_stock?: number;
  vehicles_sold_in_range?: number;
  monthly_trend?: Array<{ label: string; net?: number | null; sold_count?: number }>;
  recent_activities?: Array<{ id: number; label: string; user_name?: string; created_at: string }>;
  upcoming_dues?: Array<{ title: string; amount?: number | string | null; due_date?: string | null }>;
  recent_sales?: Array<Record<string, unknown>>;
  recent_treasury_movements?: RecentTreasuryMovement[];
};

export function getDashboard(token: string, tenantId: number): Promise<DashboardSummary> {
  return apiFetch<DashboardSummary>('/v1/dashboard', { token, tenantId });
}

export type DailyCloseRow = {
  id: number;
  occurred_at?: string | null;
  sold_at?: string | null;
  purchased_at?: string | null;
  amount?: number | null;
  plate?: string;
  contact_name?: string;
  treasury_account_name?: string;
  account_name?: string;
  description?: string;
  category_name?: string;
  vehicle_plate?: string;
  invoice_no?: string;
  direction?: 'in' | 'out';
  notes?: string;
  payment_method?: string;
};

export type DailyCloseResponse = {
  date: string;
  previous_date: string;
  next_date: string;
  is_today: boolean;
  financials_visible: boolean;
  totals: {
    purchase_total: number | null;
    sale_total: number | null;
    expense_total: number | null;
    cash_in: number | null;
    cash_out: number | null;
    net_cash: number | null;
  };
  counts: { purchases: number; sales: number; expenses: number; movements: number };
  purchases: DailyCloseRow[];
  sales: DailyCloseRow[];
  expenses: DailyCloseRow[];
  movements: DailyCloseRow[];
};

export function getDailyClose(token: string, tenantId: number, date?: string): Promise<DailyCloseResponse> {
  const q = date ? `?date=${encodeURIComponent(date)}` : '';
  return apiFetch<DailyCloseResponse>(`/v1/daily-close${q}`, { token, tenantId });
}

export type UpcomingDue = {
  kind: 'instrument' | 'loan_installment' | 'vehicle_compliance' | string;
  id: number;
  title: string;
  due_date: string;
  amount: number | string | null;
  direction?: 'received' | 'given' | string;
  sequence?: number;
};

export type UpcomingDuesResponse = {
  range: { from: string; to: string };
  days: number;
  items: UpcomingDue[];
};

export function getUpcomingDues(token: string, tenantId: number, days = 30): Promise<UpcomingDuesResponse> {
  return apiFetch<UpcomingDuesResponse>(`/v1/upcoming-dues?days=${days}`, { token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Domain listings                                                     */
/* ------------------------------------------------------------------ */

export type VehiclePhoto = {
  id: number;
  url: string;
  original_name?: string | null;
  mime_type?: string | null;
  size?: number | null;
  sort_order?: number | null;
};

export type VehicleExpense = {
  id: number;
  occurred_at?: string | null;
  description?: string | null;
  amount?: number | string | null;
  category?: { id: number; name: string } | null;
  treasury_account?: { id: number; name: string; type?: string } | null;
};

export type VehicleSaleOnVehicle = {
  id: number;
  sale_price?: number | string | null;
  sale_invoice_no?: string | null;
  sold_at?: string | null;
  payment_method?: 'cash' | 'bank_transfer' | 'credit' | 'mixed' | string | null;
  notes?: string | null;
  contact?: { id: number; name: string; type?: string; phone?: string | null; email?: string | null } | null;
  treasury_account?: { id: number; name: string; type?: string } | null;
};

export type VehicleMaintenance = {
  id: number;
  vehicle_id?: number;
  performed_at: string;
  km?: number | null;
  service_name: string;
  service_type?: 'authorized' | 'specialist' | 'owner' | 'other' | string | null;
  maintenance_type?:
    | 'periodic' | 'oil_change' | 'brake' | 'timing_belt' | 'clutch'
    | 'tire' | 'battery' | 'ac_service' | 'body_paint' | 'electrical'
    | 'general_checkup' | 'other' | string | null;
  description?: string | null;
  cost?: number | string | null;
  treasury_account_id?: number | null;
  treasury_account?: { id: number; name: string; type?: string } | null;
  invoice_no?: string | null;
  next_service_due_at?: string | null;
  next_service_due_km?: number | null;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type VehicleAccidentRecord = 'none' | 'minor' | 'major' | 'unknown';
export type VehicleChassisStatus = 'original' | 'replaced' | 'damaged' | 'unknown';
export type VehicleEngineStatus = 'original' | 'overhaul' | 'replaced' | 'unknown';
export type VehicleServiceHistory = 'authorized' | 'mixed' | 'specialist' | 'unknown';
export type VehicleBodyState = 'original' | 'painted' | 'local_paint' | 'replaced' | 'damaged';
export type VehicleBodyCondition = Record<string, VehicleBodyState | string>;

export type Vehicle = {
  id: number;
  plate: string;
  vin?: string | null;
  km?: number | null;
  brand?: string;
  model?: string;
  model_year?: number | null;
  status: 'in_stock' | 'sold' | 'reserved' | string;
  purchase_price?: number | string | null;
  sale_price?: number | string | null;
  purchase_invoice_no?: string | null;
  purchased_at?: string | null;
  sold_at?: string | null;
  notes?: string | null;
  traffic_insurance_company?: string | null;
  traffic_insurance_policy_no?: string | null;
  traffic_insurance_starts_on?: string | null;
  traffic_insurance_ends_on?: string | null;
  casco_company?: string | null;
  casco_policy_no?: string | null;
  casco_starts_on?: string | null;
  casco_ends_on?: string | null;
  inspection_valid_until?: string | null;
  motor_vehicle_tax_due_on?: string | null;
  damage_record?: number | string | null;
  accident_record?: VehicleAccidentRecord | string | null;
  chassis_status?: VehicleChassisStatus | string | null;
  engine_status?: VehicleEngineStatus | string | null;
  service_history?: VehicleServiceHistory | string | null;
  key_count?: number | null;
  body_condition?: VehicleBodyCondition | null;
  painted_parts_count?: number | null;
  changed_parts_count?: number | null;
  last_expertise_at?: string | null;
  last_expertise_company?: string | null;
  last_expertise_report_no?: string | null;
  warranty_expires_on?: string | null;
  photos?: VehiclePhoto[];
  documents?: VehicleDocument[];
  expenses?: VehicleExpense[];
  sale?: VehicleSaleOnVehicle | null;
  maintenance_records?: VehicleMaintenance[];
};

export function listVehicles(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Vehicle>> {
  return apiFetch<Paginated<Vehicle>>(`/v1/vehicles${buildListQuery(params)}`, { token, tenantId });
}

export type VehicleShareInfo = {
  enabled: boolean;
  token: string | null;
  url: string | null;
  enabled_at: string | null;
};

export type VehicleDetailResponse = {
  vehicle: Vehicle;
  computed_profit?: number | null;
  expense_total?: number | null;
  maintenance_total?: number | null;
  share?: VehicleShareInfo | null;
};

export function getVehicle(token: string, tenantId: number, id: number): Promise<VehicleDetailResponse> {
  return apiFetch<VehicleDetailResponse>(`/v1/vehicles/${id}`, { token, tenantId });
}

export function getVehicleShare(
  token: string,
  tenantId: number,
  id: number,
): Promise<VehicleShareInfo> {
  return apiFetch<VehicleShareInfo>(`/v1/vehicles/${id}/share`, { token, tenantId });
}

export function enableVehicleShare(
  token: string,
  tenantId: number,
  id: number,
  options?: { rotate?: boolean },
): Promise<VehicleShareInfo> {
  const qs = options?.rotate ? '?rotate=1' : '';
  return apiFetch<VehicleShareInfo>(`/v1/vehicles/${id}/share${qs}`, {
    method: 'POST',
    token,
    tenantId,
  });
}

export function disableVehicleShare(
  token: string,
  tenantId: number,
  id: number,
): Promise<VehicleShareInfo> {
  return apiFetch<VehicleShareInfo>(`/v1/vehicles/${id}/share`, {
    method: 'DELETE',
    token,
    tenantId,
  });
}

export function updateVehicle(
  token: string,
  tenantId: number,
  id: number,
  body: Partial<Vehicle>,
): Promise<Vehicle> {
  return apiFetch<Vehicle>(`/v1/vehicles/${id}`, {
    method: 'PATCH',
    token,
    tenantId,
    body: JSON.stringify(body),
  });
}

export function createVehicle(
  token: string,
  tenantId: number,
  body: Partial<Vehicle> & { plate: string },
): Promise<Vehicle> {
  return apiFetch<Vehicle>('/v1/vehicles', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function deleteVehicle(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/vehicles/${id}`, { method: 'DELETE', token, tenantId });
}

/** `files` React Native `expo-image-picker` sonucundaki asset'lerden (uri/name/mimeType) oluşur. */
export function uploadVehiclePhotos(
  token: string,
  tenantId: number,
  vehicleId: number,
  files: Array<{ uri: string; name: string; type: string }>,
): Promise<{ data: VehiclePhoto[] }> {
  const form = new FormData();
  files.forEach((f) => {
    // React Native fetch, { uri, name, type } şeklindeki dosya nesnelerini kabul eder.
    form.append('photos[]', f as unknown as Blob);
  });
  return apiFetch<{ data: VehiclePhoto[] }>(`/v1/vehicles/${vehicleId}/photos`, {
    method: 'POST',
    token,
    tenantId,
    body: form,
  });
}

export function deleteVehiclePhoto(token: string, tenantId: number, vehicleId: number, photoId: number): Promise<void> {
  return apiFetch<void>(`/v1/vehicles/${vehicleId}/photos/${photoId}`, { method: 'DELETE', token, tenantId });
}

export type VehicleDocument = {
  id: number;
  url: string;
  original_name?: string | null;
  mime?: string | null;
  size_bytes?: number | null;
};

export function listVehicleDocuments(token: string, tenantId: number, vehicleId: number): Promise<{ data: VehicleDocument[] }> {
  return apiFetch<{ data: VehicleDocument[] }>(`/v1/vehicles/${vehicleId}/documents`, { token, tenantId });
}

/** `files` React Native `expo-document-picker` sonucundaki asset'lerden (uri/name/mimeType) oluşur. */
export function uploadVehicleDocuments(
  token: string,
  tenantId: number,
  vehicleId: number,
  files: Array<{ uri: string; name: string; type: string }>,
): Promise<{ data: VehicleDocument[] }> {
  const form = new FormData();
  files.forEach((f) => {
    form.append('documents[]', f as unknown as Blob);
  });
  return apiFetch<{ data: VehicleDocument[] }>(`/v1/vehicles/${vehicleId}/documents`, {
    method: 'POST',
    token,
    tenantId,
    body: form,
  });
}

export function deleteVehicleDocument(token: string, tenantId: number, vehicleId: number, documentId: number): Promise<void> {
  return apiFetch<void>(`/v1/vehicles/${vehicleId}/documents/${documentId}`, { method: 'DELETE', token, tenantId });
}

export type VehicleMaintenanceListResponse = {
  data: VehicleMaintenance[];
  total_cost?: number | null;
};

export function listVehicleMaintenance(
  token: string,
  tenantId: number,
  vehicleId: number,
): Promise<VehicleMaintenanceListResponse> {
  return apiFetch<VehicleMaintenanceListResponse>(`/v1/vehicles/${vehicleId}/maintenance`, { token, tenantId });
}

export function createVehicleMaintenance(
  token: string,
  tenantId: number,
  vehicleId: number,
  body: Partial<VehicleMaintenance>,
): Promise<VehicleMaintenance> {
  return apiFetch<VehicleMaintenance>(`/v1/vehicles/${vehicleId}/maintenance`, {
    method: 'POST',
    token,
    tenantId,
    body: JSON.stringify(body),
  });
}

export function updateVehicleMaintenance(
  token: string,
  tenantId: number,
  vehicleId: number,
  id: number,
  body: Partial<VehicleMaintenance>,
): Promise<VehicleMaintenance> {
  return apiFetch<VehicleMaintenance>(`/v1/vehicles/${vehicleId}/maintenance/${id}`, {
    method: 'PATCH',
    token,
    tenantId,
    body: JSON.stringify(body),
  });
}

export function deleteVehicleMaintenance(
  token: string,
  tenantId: number,
  vehicleId: number,
  id: number,
): Promise<void> {
  return apiFetch<void>(`/v1/vehicles/${vehicleId}/maintenance/${id}`, {
    method: 'DELETE',
    token,
    tenantId,
  });
}

export type VehicleSale = {
  id: number;
  vehicle_id: number;
  vehicle?: { id: number; plate: string };
  contact_id?: number | null;
  contact?: { id: number; name: string };
  sold_at: string;
  sale_price: number | string;
  payment_method?: string;
  sale_invoice_no?: string;
  treasury_account_id?: number | null;
  notes?: string;
};

export function listVehicleSales(token: string, tenantId: number, params?: ListParams): Promise<Paginated<VehicleSale>> {
  return apiFetch<Paginated<VehicleSale>>(`/v1/vehicle-sales${buildListQuery(params)}`, { token, tenantId });
}

export type VehicleSaleInput = {
  vehicle_id: number;
  contact_id?: number | null;
  treasury_account_id?: number | null;
  sale_price: number;
  sale_invoice_no?: string | null;
  sold_at: string;
  payment_method?: string | null;
  notes?: string | null;
};

export function createVehicleSale(token: string, tenantId: number, body: VehicleSaleInput): Promise<VehicleSale> {
  return apiFetch<VehicleSale>('/v1/vehicle-sales', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function deleteVehicleSale(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/vehicle-sales/${id}`, { method: 'DELETE', token, tenantId });
}

export type Contact = {
  id: number;
  name: string;
  type: 'customer' | 'supplier' | 'both' | string;
  phone?: string | null;
  email?: string | null;
  tax_id?: string | null;
  notes?: string | null;
  balance?: number | string | null;
  risk_limit_amount?: number | string | null;
  risk_limit_action?: 'warn' | 'block' | string | null;
};

export function listContacts(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Contact>> {
  return apiFetch<Paginated<Contact>>(`/v1/contacts${buildListQuery(params)}`, { token, tenantId });
}

export type ContactMovement = {
  id: number;
  contact_id?: number;
  occurred_at: string;
  entry_type: string;
  description?: string | null;
  amount: number | string | null;
};

export type ContactDetailResponse = Contact & { movements?: ContactMovement[] };

export function getContact(token: string, tenantId: number, id: number): Promise<ContactDetailResponse> {
  return apiFetch<ContactDetailResponse>(`/v1/contacts/${id}`, { token, tenantId });
}

export function createContact(
  token: string,
  tenantId: number,
  body: {
    type: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    tax_id?: string | null;
    notes?: string | null;
    risk_limit_amount?: number | null;
    risk_limit_action?: 'warn' | 'block' | null;
  },
): Promise<Contact> {
  return apiFetch<Contact>('/v1/contacts', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateContact(
  token: string,
  tenantId: number,
  id: number,
  body: Partial<Contact>,
): Promise<Contact> {
  return apiFetch<Contact>(`/v1/contacts/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteContact(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/contacts/${id}`, { method: 'DELETE', token, tenantId });
}

export function createContactMovement(
  token: string,
  tenantId: number,
  contactId: number,
  body: { occurred_at: string; entry_type: string; description?: string | null; amount: number },
): Promise<ContactMovement> {
  return apiFetch<ContactMovement>(`/v1/contacts/${contactId}/movements`, {
    method: 'POST',
    token,
    tenantId,
    body: JSON.stringify(body),
  });
}

export type TreasuryAccount = {
  id: number;
  name: string;
  type: 'cash' | 'bank' | 'pos' | string;
  current_balance?: number | string | null;
  balance?: number | string | null;
  currency?: string | null;
  iban?: string | null;
  bank_name?: string | null;
  is_active?: boolean;
};

export async function listTreasuryAccounts(token: string, tenantId: number): Promise<{ data: TreasuryAccount[] }> {
  const res = await apiFetch<TreasuryAccount[] | Paginated<TreasuryAccount>>('/v1/treasury-accounts', { token, tenantId });
  const data = Array.isArray(res) ? res : res.data ?? [];
  return { data };
}

export type TreasuryMovement = {
  id: number;
  occurred_at: string;
  direction: 'in' | 'out';
  amount: number | string;
  description?: string | null;
};

export type TreasuryAccountDetail = TreasuryAccount & { movements?: TreasuryMovement[] };

export function getTreasuryAccount(token: string, tenantId: number, id: number): Promise<TreasuryAccountDetail> {
  return apiFetch<TreasuryAccountDetail>(`/v1/treasury-accounts/${id}`, { token, tenantId });
}

export function createTreasuryAccount(
  token: string,
  tenantId: number,
  body: { type: string; name: string; iban?: string | null; bank_name?: string | null; opening_balance?: number },
): Promise<TreasuryAccount> {
  return apiFetch<TreasuryAccount>('/v1/treasury-accounts', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateTreasuryAccount(
  token: string,
  tenantId: number,
  id: number,
  body: Partial<TreasuryAccount>,
): Promise<TreasuryAccount> {
  return apiFetch<TreasuryAccount>(`/v1/treasury-accounts/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteTreasuryAccount(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/treasury-accounts/${id}`, { method: 'DELETE', token, tenantId });
}

export function createTreasuryMovement(
  token: string,
  tenantId: number,
  accountId: number,
  body: { direction: 'in' | 'out'; amount: number; occurred_at: string; description?: string | null },
): Promise<TreasuryAccountDetail> {
  return apiFetch<TreasuryAccountDetail>(`/v1/treasury-accounts/${accountId}/movements`, {
    method: 'POST',
    token,
    tenantId,
    body: JSON.stringify(body),
  });
}

export function createTreasuryTransfer(
  token: string,
  tenantId: number,
  body: { from_account_id: number; to_account_id: number; amount: number; occurred_at: string; note?: string | null },
): Promise<unknown> {
  return apiFetch('/v1/treasury-transfers', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export type ExpenseCategory = { id: number; name: string };

export function listExpenseCategories(token: string, tenantId: number): Promise<{ data: ExpenseCategory[] } | ExpenseCategory[]> {
  return apiFetch<{ data: ExpenseCategory[] } | ExpenseCategory[]>('/v1/expense-categories', { token, tenantId });
}

export function createExpenseCategory(token: string, tenantId: number, name: string): Promise<ExpenseCategory> {
  return apiFetch<ExpenseCategory>('/v1/expense-categories', { method: 'POST', token, tenantId, body: JSON.stringify({ name }) });
}

export function updateExpenseCategory(token: string, tenantId: number, id: number, name: string): Promise<ExpenseCategory> {
  return apiFetch<ExpenseCategory>(`/v1/expense-categories/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify({ name }) });
}

export function deleteExpenseCategory(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/expense-categories/${id}`, { method: 'DELETE', token, tenantId });
}

export type Expense = {
  id: number;
  vehicle_id?: number | null;
  expense_category_id?: number | null;
  treasury_account_id?: number | null;
  contact_id?: number | null;
  category?: { id: number; name: string };
  vehicle?: { id: number; plate: string };
  contact?: { id: number; name: string } | null;
  amount: number | string;
  occurred_at: string;
  description?: string | null;
  treasury_account?: { id: number; name: string };
};

export function listExpenses(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Expense>> {
  return apiFetch<Paginated<Expense>>(`/v1/expenses${buildListQuery(params)}`, { token, tenantId });
}

export type ExpenseInput = {
  vehicle_id?: number | null;
  expense_category_id?: number | null;
  treasury_account_id?: number | null;
  contact_id?: number | null;
  amount: number;
  occurred_at: string;
  description?: string | null;
};

export function createExpense(token: string, tenantId: number, body: ExpenseInput): Promise<Expense> {
  return apiFetch<Expense>('/v1/expenses', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateExpense(token: string, tenantId: number, id: number, body: Partial<ExpenseInput>): Promise<Expense> {
  return apiFetch<Expense>(`/v1/expenses/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteExpense(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/expenses/${id}`, { method: 'DELETE', token, tenantId });
}

export type Instrument = {
  id: number;
  instrument_type: 'check' | 'promissory_note' | string;
  direction: 'received' | 'given' | string;
  status: 'pending' | 'paid' | 'bounced' | 'cancelled' | string;
  amount: number | string | null;
  due_date: string;
  party_name: string;
  bank_name?: string | null;
  serial_number?: string | null;
  notes?: string | null;
};

export function listInstruments(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Instrument>> {
  return apiFetch<Paginated<Instrument>>(`/v1/instruments${buildListQuery(params)}`, { token, tenantId });
}

export type InstrumentInput = {
  direction: 'received' | 'given';
  instrument_type: 'check' | 'promissory_note';
  party_name: string;
  amount?: number;
  due_date: string;
  status?: 'pending' | 'paid' | 'bounced' | 'cancelled';
  bank_name?: string | null;
  serial_number?: string | null;
  notes?: string | null;
};

export function createInstrument(token: string, tenantId: number, body: InstrumentInput): Promise<Instrument> {
  return apiFetch<Instrument>('/v1/instruments', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateInstrument(token: string, tenantId: number, id: number, body: Partial<InstrumentInput>): Promise<Instrument> {
  return apiFetch<Instrument>(`/v1/instruments/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteInstrument(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/instruments/${id}`, { method: 'DELETE', token, tenantId });
}

export type LoanInstallment = {
  id: number;
  loan_id?: number;
  sequence: number;
  due_date: string;
  amount: number | string | null;
  paid_amount: number | string | null;
  paid_at?: string | null;
};

export type Loan = {
  id: number;
  lender_name: string;
  principal: number | string | null;
  interest_rate?: number | string | null;
  start_date?: string | null;
  term_count?: number | null;
  installment_amount?: number | string | null;
  notes?: string | null;
  paid_sum?: number | string | null;
  installments?: LoanInstallment[];
};

export function listLoans(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Loan>> {
  return apiFetch<Paginated<Loan>>(`/v1/loans${buildListQuery(params)}`, { token, tenantId });
}

export function getLoan(token: string, tenantId: number, id: number): Promise<Loan> {
  return apiFetch<Loan>(`/v1/loans/${id}`, { token, tenantId });
}

export type LoanInput = {
  lender_name: string;
  principal: number;
  interest_rate?: number | null;
  start_date: string;
  term_count: number;
  installment_amount: number;
  notes?: string | null;
};

export function createLoan(token: string, tenantId: number, body: LoanInput): Promise<Loan> {
  return apiFetch<Loan>('/v1/loans', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateLoan(
  token: string,
  tenantId: number,
  id: number,
  body: { lender_name?: string; interest_rate?: number | null; notes?: string | null },
): Promise<Loan> {
  return apiFetch<Loan>(`/v1/loans/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteLoan(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/loans/${id}`, { method: 'DELETE', token, tenantId });
}

export function payLoanInstallment(
  token: string,
  tenantId: number,
  installmentId: number,
  body: { amount: number; paid_at: string },
): Promise<LoanInstallment> {
  return apiFetch<LoanInstallment>(`/v1/loan-installments/${installmentId}/pay`, {
    method: 'POST',
    token,
    tenantId,
    body: JSON.stringify(body),
  });
}

export type PayrollPayment = {
  id: number;
  employee_id?: number;
  amount: number | string | null;
  paid_at: string;
  period_label?: string | null;
  notes?: string | null;
};

export type Employee = {
  id: number;
  name: string;
  tc_no?: string | null;
  title?: string | null;
  department?: string | null;
  phone?: string | null;
  email?: string | null;
  hire_date?: string | null;
  salary_amount?: number | string | null;
  bank_name?: string | null;
  iban?: string | null;
  payment_cycle?: number | null;
  payment_period?: 'day' | 'week' | 'month' | 'year' | string | null;
  opening_balance?: number | string | null;
  notes?: string | null;
  payrollPayments?: PayrollPayment[];
};

export function listEmployees(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Employee>> {
  return apiFetch<Paginated<Employee>>(`/v1/employees${buildListQuery(params)}`, { token, tenantId });
}

export function getEmployee(token: string, tenantId: number, id: number): Promise<Employee> {
  return apiFetch<Employee>(`/v1/employees/${id}`, { token, tenantId });
}

export type EmployeeInput = {
  name: string;
  tc_no?: string | null;
  title?: string | null;
  department?: string | null;
  phone?: string | null;
  email?: string | null;
  hire_date?: string | null;
  salary_amount?: number | null;
  bank_name?: string | null;
  iban?: string | null;
  payment_cycle?: number | null;
  payment_period?: 'day' | 'week' | 'month' | 'year' | null;
  opening_balance?: number | null;
  notes?: string | null;
};

export function createEmployee(token: string, tenantId: number, body: EmployeeInput): Promise<Employee> {
  return apiFetch<Employee>('/v1/employees', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateEmployee(token: string, tenantId: number, id: number, body: Partial<EmployeeInput>): Promise<Employee> {
  return apiFetch<Employee>(`/v1/employees/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteEmployee(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/employees/${id}`, { method: 'DELETE', token, tenantId });
}

export function createPayroll(
  token: string,
  tenantId: number,
  employeeId: number,
  body: { amount: number; paid_at: string; period_label?: string | null; notes?: string | null },
): Promise<PayrollPayment> {
  return apiFetch<PayrollPayment>(`/v1/employees/${employeeId}/payroll`, {
    method: 'POST',
    token,
    tenantId,
    body: JSON.stringify(body),
  });
}

export function deletePayroll(token: string, tenantId: number, employeeId: number, payrollId: number): Promise<void> {
  return apiFetch<void>(`/v1/employees/${employeeId}/payroll/${payrollId}`, { method: 'DELETE', token, tenantId });
}

export type Partner = {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  share_percent?: number | string | null;
  notes?: string | null;
  sort_order?: number | null;
};

export function listPartners(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Partner>> {
  return apiFetch<Paginated<Partner>>(`/v1/partners${buildListQuery(params)}`, { token, tenantId });
}

export type PartnerInput = {
  name: string;
  email?: string | null;
  phone?: string | null;
  share_percent?: number | null;
  notes?: string | null;
  sort_order?: number | null;
};

export function createPartner(token: string, tenantId: number, body: PartnerInput): Promise<Partner> {
  return apiFetch<Partner>('/v1/partners', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updatePartner(token: string, tenantId: number, id: number, body: Partial<PartnerInput>): Promise<Partner> {
  return apiFetch<Partner>(`/v1/partners/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deletePartner(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/partners/${id}`, { method: 'DELETE', token, tenantId });
}

export type AuditLog = {
  id: number;
  action: string;
  label?: string;
  user_name?: string;
  created_at: string;
  payload?: Record<string, unknown>;
};

export function listAuditLogs(
  token: string,
  tenantId: number,
  page = 1,
): Promise<Paginated<AuditLog>> {
  return apiFetch<Paginated<AuditLog>>(`/v1/audit-logs?page=${page}`, { token, tenantId });
}

export type TenantMember = {
  id: number;
  name: string;
  email: string;
  pivot_title?: string | null;
  roles?: string[];
  direct_permissions?: string[];
};

export type TenantMembersResponse = {
  members: TenantMember[];
  grantable_permissions: string[];
};

export function listTenantMembers(token: string, tenantId: number): Promise<TenantMembersResponse> {
  return apiFetch<TenantMembersResponse>('/v1/tenant-members', { token, tenantId });
}

export function updateTenantMemberPermissions(
  token: string,
  tenantId: number,
  userId: number,
  directPermissions: string[],
): Promise<{ user: { id: number; direct_permissions: string[] } }> {
  return apiFetch<{ user: { id: number; direct_permissions: string[] } }>(`/v1/tenant-members/${userId}`, {
    method: 'PATCH',
    token,
    tenantId,
    body: JSON.stringify({ direct_permissions: directPermissions }),
  });
}

export function logoutRequest(token: string): Promise<void> {
  return apiFetch<void>('/v1/logout', { method: 'POST', token });
}

/* ------------------------------------------------------------------ */
/* Yenilenen / ileri tarihli işlemler                                  */
/* ------------------------------------------------------------------ */

export type RecurringTransaction = {
  id: number;
  treasury_account_id: number;
  treasury_account?: { id: number; name: string };
  name: string;
  direction: 'in' | 'out';
  amount: number | string;
  frequency: 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  day_of_month?: number | null;
  start_date: string;
  end_date?: string | null;
  next_run_at: string;
  last_generated_at?: string | null;
  description?: string | null;
  notes?: string | null;
  is_active: boolean;
};

export type RecurringTransactionInput = {
  treasury_account_id: number;
  name: string;
  direction: 'in' | 'out';
  amount: number;
  frequency: 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  day_of_month?: number | null;
  start_date: string;
  end_date?: string | null;
  description?: string | null;
  notes?: string | null;
};

export function listRecurringTransactions(
  token: string,
  tenantId: number,
  upcoming = false,
): Promise<{ data: RecurringTransaction[] }> {
  const q = upcoming ? '?upcoming=1' : '';
  return apiFetch<{ data: RecurringTransaction[] }>(`/v1/recurring-transactions${q}`, { token, tenantId });
}

export function createRecurringTransaction(token: string, tenantId: number, body: RecurringTransactionInput): Promise<RecurringTransaction> {
  return apiFetch<RecurringTransaction>('/v1/recurring-transactions', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateRecurringTransaction(
  token: string,
  tenantId: number,
  id: number,
  body: Partial<{ name: string; amount: number; end_date: string | null; description: string | null; notes: string | null; is_active: boolean }>,
): Promise<RecurringTransaction> {
  return apiFetch<RecurringTransaction>(`/v1/recurring-transactions/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteRecurringTransaction(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/recurring-transactions/${id}`, { method: 'DELETE', token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Çek/senet belgeleri                                                 */
/* ------------------------------------------------------------------ */

export function listInstrumentDocuments(token: string, tenantId: number, instrumentId: number): Promise<{ data: VehicleDocument[] }> {
  return apiFetch<{ data: VehicleDocument[] }>(`/v1/instruments/${instrumentId}/documents`, { token, tenantId });
}

export function uploadInstrumentDocuments(
  token: string,
  tenantId: number,
  instrumentId: number,
  files: Array<{ uri: string; name: string; type: string }>,
): Promise<{ data: VehicleDocument[] }> {
  const form = new FormData();
  files.forEach((f) => form.append('documents[]', f as unknown as Blob));
  return apiFetch<{ data: VehicleDocument[] }>(`/v1/instruments/${instrumentId}/documents`, { method: 'POST', token, tenantId, body: form });
}

export function deleteInstrumentDocument(token: string, tenantId: number, instrumentId: number, documentId: number): Promise<void> {
  return apiFetch<void>(`/v1/instruments/${instrumentId}/documents/${documentId}`, { method: 'DELETE', token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Bütçe planlama                                                      */
/* ------------------------------------------------------------------ */

export type Budget = {
  id: number;
  name: string;
  type: 'income' | 'expense';
  expense_category_id?: number | null;
  category?: { id: number; name: string } | null;
  amount: number | string | null;
  spent?: number | string | null;
  start_date: string;
  end_date?: string | null;
};

export function listBudgets(token: string, tenantId: number): Promise<{ data: Budget[] }> {
  return apiFetch<{ data: Budget[] }>('/v1/budgets', { token, tenantId });
}

export function createBudget(
  token: string,
  tenantId: number,
  body: { name: string; type: 'income' | 'expense'; expense_category_id?: number | null; amount: number; start_date: string; end_date?: string | null },
): Promise<Budget> {
  return apiFetch<Budget>('/v1/budgets', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateBudget(token: string, tenantId: number, id: number, body: Partial<Budget>): Promise<Budget> {
  return apiFetch<Budget>(`/v1/budgets/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteBudget(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/budgets/${id}`, { method: 'DELETE', token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Demirbaş takibi                                                     */
/* ------------------------------------------------------------------ */

export type FixedAsset = {
  id: number;
  name: string;
  category?: string | null;
  description?: string | null;
  purchase_price?: number | string | null;
  purchase_date?: string | null;
  current_value?: number | string | null;
  useful_life_years?: number | null;
};

export function listFixedAssets(token: string, tenantId: number, params?: ListParams): Promise<Paginated<FixedAsset>> {
  return apiFetch<Paginated<FixedAsset>>(`/v1/fixed-assets${buildListQuery(params)}`, { token, tenantId });
}

export function createFixedAsset(token: string, tenantId: number, body: Partial<FixedAsset> & { name: string }): Promise<FixedAsset> {
  return apiFetch<FixedAsset>('/v1/fixed-assets', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateFixedAsset(token: string, tenantId: number, id: number, body: Partial<FixedAsset>): Promise<FixedAsset> {
  return apiFetch<FixedAsset>(`/v1/fixed-assets/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteFixedAsset(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/fixed-assets/${id}`, { method: 'DELETE', token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Dijital cüzdan                                                      */
/* ------------------------------------------------------------------ */

export type DigitalWallet = {
  id: number;
  title: string;
  description?: string | null;
  bank_name?: string | null;
  account_holder?: string | null;
  iban?: string | null;
};

export function listDigitalWallets(token: string, tenantId: number): Promise<{ data: DigitalWallet[] }> {
  return apiFetch<{ data: DigitalWallet[] }>('/v1/digital-wallets', { token, tenantId });
}

export function createDigitalWallet(token: string, tenantId: number, body: Partial<DigitalWallet> & { title: string }): Promise<DigitalWallet> {
  return apiFetch<DigitalWallet>('/v1/digital-wallets', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateDigitalWallet(token: string, tenantId: number, id: number, body: Partial<DigitalWallet>): Promise<DigitalWallet> {
  return apiFetch<DigitalWallet>(`/v1/digital-wallets/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteDigitalWallet(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/digital-wallets/${id}`, { method: 'DELETE', token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Döviz kurları                                                       */
/* ------------------------------------------------------------------ */

export type ExchangeRate = { code: string; try_equivalent: number };
export type ExchangeRatesResponse = { updated_at: string; base: string; rates: ExchangeRate[] };

export function getExchangeRates(token: string, tenantId: number): Promise<ExchangeRatesResponse> {
  return apiFetch<ExchangeRatesResponse>('/v1/exchange-rates', { token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Ürün yönetimi                                                       */
/* ------------------------------------------------------------------ */

export type Product = {
  id: number;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  unit?: string | null;
  purchase_price?: number | string | null;
  sale_price?: number | string | null;
  stock_quantity?: number | string | null;
  category?: string | null;
  brand?: string | null;
  description?: string | null;
  is_active?: boolean;
};

export function listProducts(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Product>> {
  return apiFetch<Paginated<Product>>(`/v1/products${buildListQuery(params)}`, { token, tenantId });
}

export function createProduct(token: string, tenantId: number, body: Partial<Product> & { name: string }): Promise<Product> {
  return apiFetch<Product>('/v1/products', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateProduct(token: string, tenantId: number, id: number, body: Partial<Product>): Promise<Product> {
  return apiFetch<Product>(`/v1/products/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteProduct(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/products/${id}`, { method: 'DELETE', token, tenantId });
}

export function adjustProductStock(
  token: string,
  tenantId: number,
  id: number,
  body: { direction: 'in' | 'out'; quantity: number },
): Promise<Product> {
  return apiFetch<Product>(`/v1/products/${id}/adjust-stock`, { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

/* ------------------------------------------------------------------ */
/* Teklif yönetimi                                                     */
/* ------------------------------------------------------------------ */

export type QuoteItem = {
  id?: number;
  description: string;
  quantity: number | string;
  unit?: string | null;
  unit_price: number | string | null;
};

export type Quote = {
  id: number;
  title: string;
  contact_id?: number | null;
  contact?: { id: number; name: string } | null;
  currency?: string | null;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | string;
  notes?: string | null;
  total?: number | string | null;
  items?: QuoteItem[];
};

export function listQuotes(token: string, tenantId: number, params?: ListParams): Promise<Paginated<Quote>> {
  return apiFetch<Paginated<Quote>>(`/v1/quotes${buildListQuery(params)}`, { token, tenantId });
}

export function getQuote(token: string, tenantId: number, id: number): Promise<Quote> {
  return apiFetch<Quote>(`/v1/quotes/${id}`, { token, tenantId });
}

export function createQuote(
  token: string,
  tenantId: number,
  body: { title: string; contact_id?: number | null; status?: string; notes?: string | null; items: QuoteItem[] },
): Promise<Quote> {
  return apiFetch<Quote>('/v1/quotes', { method: 'POST', token, tenantId, body: JSON.stringify(body) });
}

export function updateQuote(
  token: string,
  tenantId: number,
  id: number,
  body: Partial<{ title: string; contact_id: number | null; status: string; notes: string | null; items: QuoteItem[] }>,
): Promise<Quote> {
  return apiFetch<Quote>(`/v1/quotes/${id}`, { method: 'PATCH', token, tenantId, body: JSON.stringify(body) });
}

export function deleteQuote(token: string, tenantId: number, id: number): Promise<void> {
  return apiFetch<void>(`/v1/quotes/${id}`, { method: 'DELETE', token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Hızlı arama                                                         */
/* ------------------------------------------------------------------ */

export type SearchResultItem = { id: number; title: string; subtitle?: string | null };
export type SearchResponse = {
  data: {
    vehicles?: SearchResultItem[];
    contacts?: SearchResultItem[];
    employees?: SearchResultItem[];
    partners?: SearchResultItem[];
  };
};

export function search(token: string, tenantId: number, query: string): Promise<SearchResponse> {
  return apiFetch<SearchResponse>(`/v1/search?q=${encodeURIComponent(query)}`, { token, tenantId });
}

/* ------------------------------------------------------------------ */
/* Raporlar                                                            */
/* ------------------------------------------------------------------ */

export type FinancialPeriodReport = {
  period: string;
  period_label: string;
  range: { from: string; to: string };
  treasury: {
    cash_in: number;
    cash_out: number;
    net_cash_movement: number;
    movement_count: number;
    movement_lines_shown: number;
  };
  vehicle_sales: { sold_count: number; profit_from_sales: number };
  expenses: { total: number; line_count: number; lines_shown: number };
  profit_loss: {
    gross_vehicle_profit: number;
    expense_total: number;
    net_operating_estimate: number;
  };
  treasury_movements: Array<{
    id: number;
    direction: string;
    amount: number;
    description?: string | null;
    occurred_at?: string | null;
  }>;
  expense_lines: Array<{ id: number; amount: number; description?: string | null; occurred_at?: string | null }>;
};

export type FinancialPeriodParams = {
  period?: 'week' | 'month' | 'year' | 'custom';
  anchor?: string;
  from?: string;
  to?: string;
  limit?: number;
};

function financialPeriodQuery(params: FinancialPeriodParams = {}): string {
  const q = new URLSearchParams();
  if (params.period) q.set('period', params.period);
  if (params.anchor) q.set('anchor', params.anchor);
  if (params.from) q.set('from', params.from);
  if (params.to) q.set('to', params.to);
  if (params.limit) q.set('limit', String(params.limit));
  const s = q.toString();
  return s ? `?${s}` : '';
}

export function getFinancialPeriodReport(
  token: string,
  tenantId: number,
  params: FinancialPeriodParams = {},
): Promise<FinancialPeriodReport> {
  return apiFetch<FinancialPeriodReport>(`/v1/reports/financial-period${financialPeriodQuery(params)}`, {
    token,
    tenantId,
  });
}

export type PeriodMetrics = {
  range: { from: string; to: string };
  profit_from_sold_vehicles: number;
  expense_total: number;
  net_estimate: number;
  vehicles_sold: number;
};

export type ProfitCompareResponse = { a: PeriodMetrics; b: PeriodMetrics };

export function getProfitCompare(
  token: string,
  tenantId: number,
  params: { a_from: string; a_to: string; b_from: string; b_to: string },
): Promise<ProfitCompareResponse> {
  const q = new URLSearchParams(params).toString();
  return apiFetch<ProfitCompareResponse>(`/v1/analytics/profit-compare?${q}`, { token, tenantId });
}

export type VehicleCompareRow = {
  id: number;
  plate: string;
  status: string;
  km?: number | null;
  purchase_price: number;
  sale_price: number | null;
  expense_total: number;
  estimated_profit: number | null;
  purchased_at?: string | null;
  sold_at?: string | null;
};

export function getVehicleCompare(token: string, tenantId: number, ids: number[]): Promise<{ vehicles: VehicleCompareRow[] }> {
  return apiFetch<{ vehicles: VehicleCompareRow[] }>(`/v1/analytics/vehicle-compare?ids=${ids.join(',')}`, {
    token,
    tenantId,
  });
}

export function reportDownloadUrl(
  kind: 'monthly-profit-pdf' | 'monthly-profit-xlsx' | 'financial-period-pdf',
  params: (FinancialPeriodParams & { month?: string }) = {},
): string {
  if (kind === 'monthly-profit-pdf') {
    const q = params.month ? `?month=${encodeURIComponent(params.month)}` : '';
    return `${API_BASE_URL}/api/v1/reports/monthly-profit.pdf${q}`;
  }
  if (kind === 'monthly-profit-xlsx') {
    const q = params.month ? `?month=${encodeURIComponent(params.month)}` : '';
    return `${API_BASE_URL}/api/v1/reports/monthly-profit.xlsx${q}`;
  }
  return `${API_BASE_URL}/api/v1/reports/financial-period.pdf${financialPeriodQuery(params)}`;
}
