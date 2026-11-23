import { API_BASE_URL } from './config';
import { apiFetch, type TermsStatus } from './api';

/** Hesap yaşam döngüsü uçları: koşul kabulü, KVKK veri dışa aktarma, hesap silme. */

export type OwnedTenant = { id: number; name: string };

export type AccountDeleteResult = { message: string; deleted_tenant_ids: number[] };

export function acceptTerms(token: string, version: string): Promise<{ terms: TermsStatus }> {
  return apiFetch<{ terms: TermsStatus }>('/v1/me/accept-terms', {
    method: 'POST',
    token,
    body: JSON.stringify({ version, accept: true }),
  });
}

export function fetchOwnedTenantsToDelete(token: string): Promise<{ owned_tenants_to_delete: OwnedTenant[] }> {
  return apiFetch<{ owned_tenants_to_delete: OwnedTenant[] }>('/v1/me', { token });
}

export function exportMyData(token: string): Promise<Record<string, unknown>> {
  return apiFetch<Record<string, unknown>>('/v1/me/export', { token });
}

export function changeMyPassword(
  token: string,
  body: { current_password: string; password: string; password_confirmation: string },
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/v1/me/password', {
    method: 'POST',
    token,
    body: JSON.stringify(body),
  });
}

export function deleteMyAccount(
  token: string,
  body: { password: string; confirm_tenant_deletion?: boolean },
): Promise<AccountDeleteResult> {
  return apiFetch<AccountDeleteResult>('/v1/me', {
    method: 'DELETE',
    token,
    body: JSON.stringify(body),
  });
}

/** Herkese açık hukuki sayfalar (Laravel Blade, taslak). */
export const LEGAL_LINKS = [
  { key: 'privacy', label: 'Gizlilik Politikası', path: '/gizlilik' },
  { key: 'kvkk', label: 'KVKK Aydınlatma Metni', path: '/kvkk' },
  { key: 'terms', label: 'Kullanım Koşulları', path: '/kullanim-kosullari' },
] as const;

export function legalUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}
