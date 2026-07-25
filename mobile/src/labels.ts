import { palette } from './theme';

export const VEHICLE_STATUS_LABELS: Record<string, string> = {
  in_stock: 'Stokta',
  sold: 'Satıldı',
  reserved: 'Rezerve',
  cancelled: 'İptal',
};

export const CONTACT_TYPE_LABELS: Record<string, string> = {
  customer: 'Müşteri',
  supplier: 'Tedarikçi',
  both: 'Müşteri & Tedarikçi',
  other: 'Diğer',
};

export const TREASURY_TYPE_LABELS: Record<string, string> = {
  cash: 'Kasa',
  bank: 'Banka',
  credit_card: 'Kredi Kartı',
  savings: 'Birikim',
};

export const INSTRUMENT_DIRECTION_LABELS: Record<string, string> = {
  received: 'Alındı',
  given: 'Verildi',
};

export const INSTRUMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Beklemede',
  paid: 'Tahsil edildi',
  bounced: 'Karşılıksız',
  cancelled: 'İptal',
};

export const INSTRUMENT_TYPE_LABELS: Record<string, string> = {
  check: 'Çek',
  promissory_note: 'Senet',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Nakit',
  bank_transfer: 'Havale/EFT',
  credit: 'Vadeli',
  mixed: 'Karma',
};

export const ROLE_LABELS: Record<string, string> = {
  owner: 'Sahip',
  manager: 'Yönetici',
  accountant: 'Muhasebe',
  staff: 'Personel',
  viewer: 'Gözlemci',
};

export const VEHICLE_ACCIDENT_LABELS: Record<string, string> = {
  none: 'Kaza kaydı yok',
  minor: 'Hafif hasar',
  major: 'Ağır hasar',
  unknown: 'Bilinmiyor',
};

export const VEHICLE_CHASSIS_LABELS: Record<string, string> = {
  original: 'Orijinal',
  replaced: 'Değişmiş',
  damaged: 'Hasarlı',
  unknown: 'Bilinmiyor',
};

export const VEHICLE_ENGINE_LABELS: Record<string, string> = {
  original: 'Orijinal',
  overhaul: 'Revize',
  replaced: 'Değişmiş',
  unknown: 'Bilinmiyor',
};

export const VEHICLE_SERVICE_HISTORY_LABELS: Record<string, string> = {
  authorized: 'Yetkili servis',
  mixed: 'Karma',
  specialist: 'Özel servis',
  unknown: 'Bilinmiyor',
};

export const VEHICLE_BODY_STATE_LABELS: Record<string, string> = {
  original: 'Orijinal',
  painted: 'Boyalı',
  local_paint: 'Lokal boya',
  replaced: 'Değişen',
  damaged: 'Hasarlı',
};

export const VEHICLE_MAINTENANCE_TYPE_LABELS: Record<string, string> = {
  periodic: 'Periyodik bakım',
  oil_change: 'Yağ değişimi',
  brake: 'Fren bakımı',
  timing_belt: 'Triger seti',
  clutch: 'Debriyaj',
  tire: 'Lastik',
  battery: 'Akü',
  ac_service: 'Klima bakımı',
  body_paint: 'Kaporta/boya',
  electrical: 'Elektrik',
  general_checkup: 'Genel kontrol',
  other: 'Diğer',
};

export const VEHICLE_SERVICE_TYPE_LABELS: Record<string, string> = {
  authorized: 'Yetkili servis',
  specialist: 'Özel servis',
  owner: 'Kendi imkânlarıyla',
  other: 'Diğer',
};

export const VEHICLE_BODY_PANELS: Array<{ key: string; label: string }> = [
  { key: 'on_tampon', label: 'Ön tampon' },
  { key: 'arka_tampon', label: 'Arka tampon' },
  { key: 'motor_kaputu', label: 'Motor kaputu' },
  { key: 'bagaj_kaputu', label: 'Bagaj kaputu' },
  { key: 'tavan', label: 'Tavan' },
  { key: 'on_panel', label: 'Ön panel' },
  { key: 'on_sol_camurluk', label: 'Ön sol çamurluk' },
  { key: 'on_sag_camurluk', label: 'Ön sağ çamurluk' },
  { key: 'on_sol_kapi', label: 'Ön sol kapı' },
  { key: 'on_sag_kapi', label: 'Ön sağ kapı' },
  { key: 'arka_sol_kapi', label: 'Arka sol kapı' },
  { key: 'arka_sag_kapi', label: 'Arka sağ kapı' },
  { key: 'arka_sol_camurluk', label: 'Arka sol çamurluk' },
  { key: 'arka_sag_camurluk', label: 'Arka sağ çamurluk' },
  { key: 'orta_direk_sol', label: 'Orta direk sol' },
  { key: 'orta_direk_sag', label: 'Orta direk sağ' },
];

/** Backend `RbacBootstrapper::PERMISSIONS` ile birebir — modüle göre gruplu. */
export const PERMISSION_GROUPS: Array<{ title: string; permissions: Array<{ key: string; label: string }> }> = [
  {
    title: 'Genel',
    permissions: [
      { key: 'dashboard.view', label: 'Panolar & gün sonu' },
      { key: 'financials.view', label: 'Finansal tutarları görme' },
      { key: 'analytics.view', label: 'Analiz & karşılaştırmalar' },
      { key: 'audit_logs.view', label: 'Aktivite günlüğü' },
      { key: 'users.manage', label: 'Ekip & yetki yönetimi' },
    ],
  },
  {
    title: 'Araçlar',
    permissions: [
      { key: 'vehicles.view', label: 'Araçları görme' },
      { key: 'vehicles.manage', label: 'Araç ekle/düzenle/sil' },
      { key: 'vehicle_sales.view', label: 'Satışları görme' },
      { key: 'vehicle_sales.manage', label: 'Satış oluştur/iptal et' },
    ],
  },
  {
    title: 'Muhasebe',
    permissions: [
      { key: 'contacts.view', label: 'Carileri görme' },
      { key: 'contacts.manage', label: 'Cari ekle/düzenle/sil' },
      { key: 'treasury.view', label: 'Kasa & bankayı görme' },
      { key: 'treasury.manage', label: 'Kasa hareketi/transfer' },
      { key: 'expenses.view', label: 'Masrafları görme' },
      { key: 'expenses.manage', label: 'Masraf ekle/düzenle/sil' },
      { key: 'instruments.view', label: 'Çek & senedi görme' },
      { key: 'instruments.manage', label: 'Çek & senet yönetimi' },
      { key: 'loans.view', label: 'Kredileri görme' },
      { key: 'loans.manage', label: 'Kredi yönetimi & taksit ödeme' },
      { key: 'employees.view', label: 'Personeli görme' },
      { key: 'employees.manage', label: 'Personel & bordro yönetimi' },
      { key: 'partners.view', label: 'Ortakları görme' },
      { key: 'partners.manage', label: 'Ortak ekle/düzenle/sil' },
    ],
  },
  {
    title: 'Raporlar',
    permissions: [
      { key: 'reports.view', label: 'Raporları görme' },
      { key: 'reports.export', label: 'Rapor dışa aktarma (PDF/Excel)' },
    ],
  },
];

export const labelOf = (dict: Record<string, string>, key?: string | null, fallback = '—'): string => {
  if (!key) return fallback;
  return dict[key] ?? key;
};

/** Enum → rozet renkleri. UI tutarlılığı için tek noktadan gelsin. */
export const VEHICLE_STATUS_BADGE: Record<string, { bg: string; fg: string }> = {
  in_stock: { bg: palette.badgeStockBg, fg: palette.badgeStockFg },
  sold: { bg: palette.badgeSoldBg, fg: palette.badgeSoldFg },
  reserved: { bg: 'rgba(245,158,11,0.2)', fg: '#fbbf24' },
  cancelled: { bg: 'rgba(248,113,113,0.2)', fg: '#fca5a5' },
};

export const CONTACT_TYPE_BADGE: Record<string, { bg: string; fg: string }> = {
  customer: { bg: palette.badgeCustomerBg, fg: palette.badgeCustomerFg },
  supplier: { bg: palette.badgeSupplierBg, fg: palette.badgeSupplierFg },
};

export const INSTRUMENT_STATUS_BADGE: Record<string, { bg: string; fg: string }> = {
  pending: { bg: 'rgba(245,158,11,0.18)', fg: '#fbbf24' },
  paid: { bg: palette.badgeSoldBg, fg: palette.badgeSoldFg },
  bounced: { bg: 'rgba(248,113,113,0.18)', fg: '#fca5a5' },
  cancelled: { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1' },
};
