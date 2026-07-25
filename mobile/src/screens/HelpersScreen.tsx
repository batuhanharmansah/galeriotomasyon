import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { formatMoney } from '../components/MoneyText';
import { FormSheet, LabeledInput, EnumPicker } from '../components/FormSheet';
import { palette, radius, spacing, typography } from '../theme';

type ToolId =
  | 'kdv'
  | 'kredi'
  | 'yuzde'
  | 'kar_zarar'
  | 'iskonto'
  | 'amortisman'
  | 'tarih'
  | 'birim'
  | 'yakit';

const TOOLS: Array<{ id: ToolId; label: string; desc: string; icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = [
  { id: 'kredi', label: 'Kredi/Taksit Hesaplayıcı', desc: 'Aylık taksit ve toplam geri ödeme', icon: 'cash-outline', color: '#34d399', bg: 'rgba(34,211,165,0.18)' },
  { id: 'kdv', label: 'KDV Hesaplayıcı', desc: 'KDV dahil/hariç hesaplama', icon: 'receipt-outline', color: '#7dd3fc', bg: 'rgba(56,189,248,0.18)' },
  { id: 'yuzde', label: 'Yüzde Hesaplayıcı', desc: 'Yüzdelik hesaplamalar', icon: 'calculator-outline', color: '#fbbf24', bg: 'rgba(245,158,11,0.18)' },
  { id: 'kar_zarar', label: 'Kâr-Zarar Hesaplayıcı', desc: 'Alış/satış kârlılık analizi', icon: 'trending-up-outline', color: '#a78bfa', bg: 'rgba(139,92,246,0.22)' },
  { id: 'iskonto', label: 'İskonto Hesaplayıcı', desc: 'İndirimli fiyat hesaplama', icon: 'pricetag-outline', color: '#f472b6', bg: 'rgba(244,114,182,0.18)' },
  { id: 'amortisman', label: 'Amortisman Hesaplayıcı', desc: 'Varlık amortisman hesaplama', icon: 'trending-down-outline', color: '#fca5a5', bg: 'rgba(248,113,113,0.18)' },
  { id: 'tarih', label: 'Tarih Hesaplayıcı', desc: 'Tarihler arası gün farkı', icon: 'calendar-outline', color: '#67e8f9', bg: 'rgba(6,182,212,0.18)' },
  { id: 'birim', label: 'Birim Çevirici', desc: 'Km/mil, litre/galon, kg/lb', icon: 'swap-horizontal-outline', color: '#93c5fd', bg: 'rgba(96,165,250,0.18)' },
  { id: 'yakit', label: 'Yakıt Maliyeti Hesaplayıcı', desc: 'Mesafe ve tüketime göre maliyet', icon: 'flame-outline', color: '#fb923c', bg: 'rgba(251,146,60,0.18)' },
];

export function HelpersScreen() {
  const [active, setActive] = useState<ToolId | null>(null);
  const tool = TOOLS.find((t) => t.id === active) ?? null;

  return (
    <Screen>
      <Header title="Yardımcı Araçlar" subtitle="İşinizi kolaylaştıracak pratik hesaplama araçları" />
      <View style={styles.grid}>
        {TOOLS.map((t) => (
          <Pressable key={t.id} onPress={() => setActive(t.id)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
            <View style={[styles.tileIcon, { backgroundColor: t.bg }]}>
              <Ionicons name={t.icon} size={22} color={t.color} />
            </View>
            <Text style={styles.tileLabel}>{t.label}</Text>
            <Text style={styles.tileDesc}>{t.desc}</Text>
          </Pressable>
        ))}
      </View>

      <FormSheet visible={!!tool} title={tool?.label ?? ''} onClose={() => setActive(null)}>
        {tool ? <ToolBody id={tool.id} /> : null}
      </FormSheet>
    </Screen>
  );
}

function ToolBody({ id }: { id: ToolId }) {
  switch (id) {
    case 'kdv':
      return <VatCalculator />;
    case 'kredi':
      return <LoanCalculator />;
    case 'yuzde':
      return <PercentCalculator />;
    case 'kar_zarar':
      return <ProfitCalculator />;
    case 'iskonto':
      return <DiscountCalculator />;
    case 'amortisman':
      return <DepreciationCalculator />;
    case 'tarih':
      return <DateCalculator />;
    case 'birim':
      return <UnitConverter />;
    case 'yakit':
      return <FuelCalculator />;
    default:
      return null;
  }
}

function Result({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.result}>
      <Text style={styles.resultLabel}>{label}</Text>
      <Text style={styles.resultValue}>{value}</Text>
    </View>
  );
}

function num(v: string): number {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

/* KDV */
function VatCalculator() {
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('20');
  const [mode, setMode] = useState<'exclude' | 'include'>('exclude');
  const a = num(amount);
  const r = num(rate);
  const result = useMemo(() => {
    if (mode === 'exclude') {
      const vat = (a * r) / 100;
      return { base: a, vat, total: a + vat };
    }
    const base = a / (1 + r / 100);
    return { base, vat: a - base, total: a };
  }, [a, r, mode]);

  return (
    <>
      <EnumPicker label="Girilen tutar" value={mode} options={{ exclude: 'KDV hariç tutar', include: 'KDV dahil tutar' }} onChange={(v) => setMode(v as typeof mode)} />
      <LabeledInput label="Tutar (₺)" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="KDV oranı (%)" value={rate} onChangeText={setRate} placeholder="20" keyboardType="decimal-pad" />
      <Result label="KDV hariç" value={`${formatMoney(result.base)} ₺`} />
      <Result label="KDV tutarı" value={`${formatMoney(result.vat)} ₺`} />
      <Result label="KDV dahil toplam" value={`${formatMoney(result.total)} ₺`} />
    </>
  );
}

/* Kredi / Taksit */
function LoanCalculator() {
  const [principal, setPrincipal] = useState('');
  const [monthlyRate, setMonthlyRate] = useState('');
  const [months, setMonths] = useState('12');
  const p = num(principal);
  const r = num(monthlyRate) / 100;
  const n = Math.max(1, Math.round(num(months)));
  const result = useMemo(() => {
    if (p <= 0 || n <= 0) return { installment: 0, total: 0, interest: 0 };
    const installment = r > 0 ? (p * r) / (1 - Math.pow(1 + r, -n)) : p / n;
    const total = installment * n;
    return { installment, total, interest: total - p };
  }, [p, r, n]);

  return (
    <>
      <LabeledInput label="Anapara (₺)" value={principal} onChangeText={setPrincipal} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Aylık faiz oranı (%)" value={monthlyRate} onChangeText={setMonthlyRate} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Taksit sayısı (ay)" value={months} onChangeText={setMonths} placeholder="12" keyboardType="number-pad" />
      <Result label="Aylık taksit" value={`${formatMoney(result.installment)} ₺`} />
      <Result label="Toplam geri ödeme" value={`${formatMoney(result.total)} ₺`} />
      <Result label="Toplam faiz" value={`${formatMoney(result.interest)} ₺`} />
    </>
  );
}

/* Yüzde */
function PercentCalculator() {
  const [base, setBase] = useState('');
  const [percent, setPercent] = useState('');
  const b = num(base);
  const p = num(percent);

  return (
    <>
      <LabeledInput label="Sayı" value={base} onChangeText={setBase} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Yüzde (%)" value={percent} onChangeText={setPercent} placeholder="0" keyboardType="decimal-pad" />
      <Result label={`${b || 0} sayısının %${p || 0}'i`} value={formatMoney((b * p) / 100)} />
      <Result label={`%${p || 0} artış`} value={formatMoney(b + (b * p) / 100)} />
      <Result label={`%${p || 0} azalış`} value={formatMoney(b - (b * p) / 100)} />
    </>
  );
}

/* Kâr-Zarar */
function ProfitCalculator() {
  const [buy, setBuy] = useState('');
  const [sell, setSell] = useState('');
  const b = num(buy);
  const s = num(sell);
  const profit = s - b;
  const margin = s > 0 ? (profit / s) * 100 : 0;
  const markup = b > 0 ? (profit / b) * 100 : 0;

  return (
    <>
      <LabeledInput label="Alış fiyatı (₺)" value={buy} onChangeText={setBuy} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Satış fiyatı (₺)" value={sell} onChangeText={setSell} placeholder="0" keyboardType="decimal-pad" />
      <Result label="Kâr/Zarar" value={`${formatMoney(profit)} ₺`} />
      <Result label="Kâr marjı (satışa göre)" value={`%${margin.toFixed(1)}`} />
      <Result label="Kâr yüzdesi (alışa göre)" value={`%${markup.toFixed(1)}`} />
    </>
  );
}

/* İskonto */
function DiscountCalculator() {
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('');
  const pr = num(price);
  const d = num(discount);
  const discounted = pr - (pr * d) / 100;

  return (
    <>
      <LabeledInput label="Fiyat (₺)" value={price} onChangeText={setPrice} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="İskonto (%)" value={discount} onChangeText={setDiscount} placeholder="0" keyboardType="decimal-pad" />
      <Result label="İndirim tutarı" value={`${formatMoney(pr - discounted)} ₺`} />
      <Result label="İndirimli fiyat" value={`${formatMoney(discounted)} ₺`} />
    </>
  );
}

/* Amortisman (doğrusal) */
function DepreciationCalculator() {
  const [value, setValue] = useState('');
  const [years, setYears] = useState('5');
  const [salvage, setSalvage] = useState('0');
  const v = num(value);
  const y = Math.max(1, Math.round(num(years)));
  const s = num(salvage);
  const annual = (v - s) / y;

  return (
    <>
      <LabeledInput label="Varlık değeri (₺)" value={value} onChangeText={setValue} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Kullanım ömrü (yıl)" value={years} onChangeText={setYears} placeholder="5" keyboardType="number-pad" />
      <LabeledInput label="Hurda değeri (₺)" value={salvage} onChangeText={setSalvage} placeholder="0" keyboardType="decimal-pad" />
      <Result label="Yıllık amortisman" value={`${formatMoney(annual)} ₺`} />
      <Result label="Aylık amortisman" value={`${formatMoney(annual / 12)} ₺`} />
    </>
  );
}

/* Tarih farkı */
function DateCalculator() {
  const today = new Date().toISOString().slice(0, 10);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const diffDays = useMemo(() => {
    const s = new Date(start);
    const e = new Date(end);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
    return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  }, [start, end]);

  return (
    <>
      <LabeledInput label="Başlangıç (YYYY-AA-GG)" value={start} onChangeText={setStart} placeholder={today} />
      <LabeledInput label="Bitiş (YYYY-AA-GG)" value={end} onChangeText={setEnd} placeholder={today} />
      <Result label="Gün farkı" value={diffDays == null ? '—' : `${diffDays} gün`} />
      <Result label="Hafta olarak" value={diffDays == null ? '—' : `${(diffDays / 7).toFixed(1)} hafta`} />
    </>
  );
}

/* Birim çevirici */
function UnitConverter() {
  const [kind, setKind] = useState<'km_mil' | 'litre_galon' | 'kg_lb'>('km_mil');
  const [value, setValue] = useState('');
  const v = num(value);
  const factors: Record<typeof kind, { fwd: number; fromLabel: string; toLabel: string }> = {
    km_mil: { fwd: 0.621371, fromLabel: 'Km', toLabel: 'Mil' },
    litre_galon: { fwd: 0.264172, fromLabel: 'Litre', toLabel: 'Galon (US)' },
    kg_lb: { fwd: 2.20462, fromLabel: 'Kg', toLabel: 'Lb' },
  };
  const f = factors[kind];

  return (
    <>
      <EnumPicker label="Birim" value={kind} options={{ km_mil: 'Km ↔ Mil', litre_galon: 'Litre ↔ Galon', kg_lb: 'Kg ↔ Lb' }} onChange={(val) => setKind(val as typeof kind)} />
      <LabeledInput label={`${f.fromLabel} değeri`} value={value} onChangeText={setValue} placeholder="0" keyboardType="decimal-pad" />
      <Result label={`${f.toLabel} karşılığı`} value={(v * f.fwd).toFixed(3)} />
      <Result label={`Tersi (${f.toLabel} → ${f.fromLabel})`} value={(v / f.fwd).toFixed(3)} />
    </>
  );
}

/* Yakıt maliyeti */
function FuelCalculator() {
  const [distance, setDistance] = useState('');
  const [consumption, setConsumption] = useState('');
  const [price, setPrice] = useState('');
  const d = num(distance);
  const c = num(consumption);
  const p = num(price);
  const liters = (d / 100) * c;
  const cost = liters * p;

  return (
    <>
      <LabeledInput label="Mesafe (km)" value={distance} onChangeText={setDistance} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Ortalama tüketim (L/100km)" value={consumption} onChangeText={setConsumption} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Yakıt fiyatı (₺/litre)" value={price} onChangeText={setPrice} placeholder="0" keyboardType="decimal-pad" />
      <Result label="Tüketilecek yakıt" value={`${liters.toFixed(1)} litre`} />
      <Result label="Toplam maliyet" value={`${formatMoney(cost)} ₺`} />
    </>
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
  tileIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  tileLabel: { ...typography.subtitle, color: palette.textStrong },
  tileDesc: { ...typography.caption, color: palette.textMuted, fontWeight: '500' },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: palette.bgSoft,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
  },
  resultLabel: { ...typography.caption, color: palette.textMuted, fontWeight: '600', flexShrink: 1, marginRight: spacing.sm },
  resultValue: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
});
