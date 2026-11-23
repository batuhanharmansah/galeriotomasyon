import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { PrimaryButton } from '../components/PrimaryButton';
import { LegalLinks } from '../components/LegalLinks';
import { useAuth } from '../auth/AuthContext';
import { palette, radius, spacing, typography } from '../theme';
import type { MoreScreenProps } from '../navigation/types';

type TileKey =
  | 'VehicleSales'
  | 'Treasury'
  | 'Expenses'
  | 'Instruments'
  | 'Loans'
  | 'Employees'
  | 'Partners'
  | 'Reminders'
  | 'Activity'
  | 'Team'
  | 'RecurringTransactions'
  | 'Helpers'
  | 'Budgets'
  | 'FixedAssets'
  | 'DigitalWallets'
  | 'ExchangeRates'
  | 'Products'
  | 'Quotes'
  | 'Search'
  | 'Reports'
  | 'Analytics'
  | 'Account';

type Tile = {
  key: TileKey;
  label: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
  /** Hepsi gerekli (backend rota izinleriyle aynı). Boşsa herkese açık. */
  perms?: string[];
};

const TILES: Tile[] = [
  { perms: ['vehicle_sales.view', 'financials.view'], key: 'VehicleSales', label: 'Araç satışları', desc: 'Satış hareketleri', icon: 'pricetag', color: '#34d399', bg: 'rgba(34,211,165,0.18)' },
  { perms: ['treasury.view'], key: 'Treasury', label: 'Kasa & banka', desc: 'Nakit, banka, POS', icon: 'wallet', color: '#7dd3fc', bg: 'rgba(56,189,248,0.18)' },
  { perms: ['expenses.view'], key: 'Expenses', label: 'Masraflar', desc: 'Gider hareketleri', icon: 'receipt', color: '#fca5a5', bg: 'rgba(248,113,113,0.18)' },
  { perms: ['instruments.view'], key: 'Instruments', label: 'Çek & senet', desc: 'Vadeli evraklar', icon: 'reader', color: '#fbbf24', bg: 'rgba(251,191,36,0.18)' },
  { perms: ['loans.view'], key: 'Loans', label: 'Krediler', desc: 'Banka kredileri', icon: 'trending-up', color: '#a78bfa', bg: 'rgba(139,92,246,0.22)' },
  { perms: ['employees.view'], key: 'Employees', label: 'Personel', desc: 'Çalışanlar', icon: 'people-circle', color: '#93c5fd', bg: 'rgba(96,165,250,0.18)' },
  { perms: ['partners.view'], key: 'Partners', label: 'Ortaklar', desc: 'Hisse dağılımı', icon: 'people', color: '#c4b5fd', bg: 'rgba(139,92,246,0.22)' },
  { perms: ['dashboard.view'], key: 'Reminders', label: 'Yaklaşan işler', desc: 'Sigorta, muayene, taksit', icon: 'alarm', color: '#fde68a', bg: 'rgba(245,158,11,0.18)' },
  { perms: ['audit_logs.view'], key: 'Activity', label: 'Aktivite', desc: 'Audit günlüğü', icon: 'pulse', color: '#67e8f9', bg: 'rgba(6,182,212,0.18)' },
  { perms: ['users.manage'], key: 'Team', label: 'Ekip & yetkiler', desc: 'Kullanıcı rolleri', icon: 'shield-checkmark', color: '#f0abfc', bg: 'rgba(232,121,249,0.18)' },
  { perms: ['__reports__'], key: 'Reports', label: 'Raporlar', desc: 'Finansal özet & dışa aktar', icon: 'bar-chart', color: '#7dd3fc', bg: 'rgba(56,189,248,0.18)' },
  { perms: ['financials.view'], key: 'Analytics', label: 'Analiz & Kıyaslama', desc: 'Dönem & araç karşılaştırma', icon: 'analytics', color: '#34d399', bg: 'rgba(52,211,153,0.18)' },
  { perms: ['dashboard.view'], key: 'Search', label: 'Hızlı arama', desc: 'Araç, cari, personel', icon: 'search', color: '#a5b4fc', bg: 'rgba(99,102,241,0.18)' },
  { perms: ['treasury.view'], key: 'RecurringTransactions', label: 'Yenilenen işlemler', desc: 'Sabit gider/gelir planı', icon: 'repeat', color: '#6ee7b7', bg: 'rgba(52,211,153,0.18)' },
  { perms: ['treasury.view'], key: 'Budgets', label: 'Bütçe planlama', desc: 'Kategori bazlı bütçe', icon: 'pie-chart', color: '#fca5a5', bg: 'rgba(248,113,113,0.18)' },
  { perms: ['products.view'], key: 'Products', label: 'Ürün yönetimi', desc: 'Yedek parça & stok', icon: 'cube', color: '#93c5fd', bg: 'rgba(96,165,250,0.18)' },
  { perms: ['quotes.view'], key: 'Quotes', label: 'Teklifler', desc: 'Fiyat teklifi hazırla', icon: 'document-text', color: '#fde68a', bg: 'rgba(245,158,11,0.18)' },
  { perms: ['fixed_assets.view'], key: 'FixedAssets', label: 'Demirbaşlar', desc: 'Sabit kıymet takibi', icon: 'business', color: '#c4b5fd', bg: 'rgba(139,92,246,0.22)' },
  { perms: ['treasury.view'], key: 'DigitalWallets', label: 'Dijital cüzdan', desc: 'Banka/IBAN bilgileri', icon: 'card', color: '#67e8f9', bg: 'rgba(6,182,212,0.18)' },
  { perms: ['dashboard.view'], key: 'ExchangeRates', label: 'Döviz kurları', desc: 'Güncel TL karşılıkları', icon: 'cash', color: '#34d399', bg: 'rgba(34,211,165,0.18)' },
  { key: 'Helpers', label: 'Yardımcı araçlar', desc: 'Hesap makineleri', icon: 'calculator', color: '#f0abfc', bg: 'rgba(232,121,249,0.18)' },
  { key: 'Account', label: 'Hesap & gizlilik', desc: 'KVKK, verilerim, hesabı sil', icon: 'lock-closed', color: '#fca5a5', bg: 'rgba(248,113,113,0.18)' },
];

function canSee(t: Tile, has: (p: string) => boolean): boolean {
  if (!t.perms?.length) return true;
  // Raporlar: reports.view VEYA reports.export (+ financials.view) — rota izinleriyle aynı.
  if (t.perms[0] === '__reports__') return (has('reports.view') || has('reports.export')) && has('financials.view');
  return t.perms.every((p) => has(p));
}

export function MoreIndexScreen({ navigation }: MoreScreenProps<'MoreIndex'>) {
  const { logout, user, tenants, tenantId, hasPermission } = useAuth();
  const tenantName = tenants.find((t) => t.id === tenantId)?.name ?? '';

  return (
    <Screen>
      <Header title="Tüm modüller" subtitle={`${user?.name ?? ''} · ${tenantName}`} />
      <Card>
        <View style={styles.grid}>
          {TILES.filter((t) => canSee(t, hasPermission)).map((t) => (
            <Tile key={t.key} tile={t} onPress={() => navigation.navigate(t.key)} />
          ))}
        </View>
      </Card>

      <View style={{ height: spacing.md }} />
      <PrimaryButton title="Çıkış yap" variant="danger" onPress={() => void logout()} />
      <LegalLinks />
    </Screen>
  );
}

function Tile({ tile, onPress }: { tile: Tile; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}>
      <View style={[styles.tileIcon, { backgroundColor: tile.bg }]}>
        <Ionicons name={tile.icon} size={22} color={tile.color} />
      </View>
      <Text style={styles.tileLabel}>{tile.label}</Text>
      <Text style={styles.tileDesc}>{tile.desc}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  tile: {
    width: '48%',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    gap: 6,
  },
  tilePressed: { backgroundColor: palette.surfaceStrong, opacity: 0.95 },
  tileIcon: {
    width: 40, height: 40, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 4,
  },
  tileLabel: { ...typography.subtitle, color: palette.textStrong },
  tileDesc: { ...typography.caption, color: palette.textMuted, fontWeight: '500' },
});
