import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { ErrorBanner } from '../components/ErrorBanner';
import { PrimaryButton } from '../components/PrimaryButton';
import { LabeledInput, EnumPicker } from '../components/FormSheet';
import { useAuth } from '../auth/AuthContext';
import { createVehicle, updateVehicle, type Vehicle } from '../api';
import {
  VEHICLE_ACCIDENT_LABELS,
  VEHICLE_BODY_PANELS,
  VEHICLE_BODY_STATE_LABELS,
  VEHICLE_CHASSIS_LABELS,
  VEHICLE_ENGINE_LABELS,
  VEHICLE_SERVICE_HISTORY_LABELS,
} from '../labels';
import type { VehiclesScreenProps } from '../navigation/types';
import { palette, spacing, typography } from '../theme';

type Props = VehiclesScreenProps<'VehicleForm'>;

export function VehicleFormScreen({ route, navigation }: Props) {
  const { token, tenantId, hasPermission } = useAuth();
  const canFin = hasPermission('financials.view');
  const mode = route.params.mode;
  const v = mode === 'edit' ? route.params.vehicle : null;

  const [plate, setPlate] = useState(v?.plate ?? '');
  const [vin, setVin] = useState(v?.vin ?? '');
  const [km, setKm] = useState(v?.km != null ? String(v.km) : '');
  const [purchaseInvoiceNo, setPurchaseInvoiceNo] = useState(v?.purchase_invoice_no ?? '');
  const [purchasedAt, setPurchasedAt] = useState(v?.purchased_at?.slice(0, 10) ?? '');
  const [purchasePrice, setPurchasePrice] = useState(v?.purchase_price != null ? String(v.purchase_price) : '');
  const [notes, setNotes] = useState(v?.notes ?? '');

  const [trafficCompany, setTrafficCompany] = useState(v?.traffic_insurance_company ?? '');
  const [trafficPolicyNo, setTrafficPolicyNo] = useState(v?.traffic_insurance_policy_no ?? '');
  const [trafficStarts, setTrafficStarts] = useState(v?.traffic_insurance_starts_on?.slice(0, 10) ?? '');
  const [trafficEnds, setTrafficEnds] = useState(v?.traffic_insurance_ends_on?.slice(0, 10) ?? '');

  const [cascoCompany, setCascoCompany] = useState(v?.casco_company ?? '');
  const [cascoPolicyNo, setCascoPolicyNo] = useState(v?.casco_policy_no ?? '');
  const [cascoStarts, setCascoStarts] = useState(v?.casco_starts_on?.slice(0, 10) ?? '');
  const [cascoEnds, setCascoEnds] = useState(v?.casco_ends_on?.slice(0, 10) ?? '');

  const [inspectionValidUntil, setInspectionValidUntil] = useState(v?.inspection_valid_until?.slice(0, 10) ?? '');
  const [mtvDueOn, setMtvDueOn] = useState(v?.motor_vehicle_tax_due_on?.slice(0, 10) ?? '');

  const [damageRecord, setDamageRecord] = useState(v?.damage_record != null ? String(v.damage_record) : '');
  const [accidentRecord, setAccidentRecord] = useState(v?.accident_record ?? 'unknown');
  const [chassisStatus, setChassisStatus] = useState(v?.chassis_status ?? 'unknown');
  const [engineStatus, setEngineStatus] = useState(v?.engine_status ?? 'unknown');
  const [serviceHistory, setServiceHistory] = useState(v?.service_history ?? 'unknown');
  const [keyCount, setKeyCount] = useState(v?.key_count != null ? String(v.key_count) : '');

  const [lastExpertiseAt, setLastExpertiseAt] = useState(v?.last_expertise_at?.slice(0, 10) ?? '');
  const [lastExpertiseCompany, setLastExpertiseCompany] = useState(v?.last_expertise_company ?? '');
  const [lastExpertiseReportNo, setLastExpertiseReportNo] = useState(v?.last_expertise_report_no ?? '');
  const [warrantyExpiresOn, setWarrantyExpiresOn] = useState(v?.warranty_expires_on?.slice(0, 10) ?? '');

  const [bodyCondition, setBodyCondition] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = {};
    const existing = (v?.body_condition ?? {}) as Record<string, string>;
    VEHICLE_BODY_PANELS.forEach((p) => {
      base[p.key] = existing[p.key] || 'original';
    });
    return base;
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!plate.trim()) {
      Alert.alert('Eksik bilgi', 'Plaka zorunludur.');
      return;
    }
    if (mode === 'create' && canFin && !purchasePrice) {
      Alert.alert('Eksik bilgi', 'Alış fiyatı zorunludur.');
      return;
    }

    const body: Partial<Vehicle> & { plate: string } = {
      plate: plate.trim().toUpperCase(),
      vin: vin.trim() || null,
      km: km ? parseInt(km, 10) : null,
      purchase_invoice_no: purchaseInvoiceNo.trim() || null,
      purchased_at: purchasedAt || null,
      notes: notes.trim() || null,
      traffic_insurance_company: trafficCompany.trim() || null,
      traffic_insurance_policy_no: trafficPolicyNo.trim() || null,
      traffic_insurance_starts_on: trafficStarts || null,
      traffic_insurance_ends_on: trafficEnds || null,
      casco_company: cascoCompany.trim() || null,
      casco_policy_no: cascoPolicyNo.trim() || null,
      casco_starts_on: cascoStarts || null,
      casco_ends_on: cascoEnds || null,
      inspection_valid_until: inspectionValidUntil || null,
      motor_vehicle_tax_due_on: mtvDueOn || null,
      damage_record: damageRecord ? parseFloat(damageRecord.replace(',', '.')) : null,
      accident_record: accidentRecord,
      chassis_status: chassisStatus,
      engine_status: engineStatus,
      service_history: serviceHistory,
      key_count: keyCount ? parseInt(keyCount, 10) : null,
      body_condition: bodyCondition,
      last_expertise_at: lastExpertiseAt || null,
      last_expertise_company: lastExpertiseCompany.trim() || null,
      last_expertise_report_no: lastExpertiseReportNo.trim() || null,
      warranty_expires_on: warrantyExpiresOn || null,
    };
    if (canFin) {
      body.purchase_price = purchasePrice ? parseFloat(purchasePrice.replace(',', '.')) : 0;
    }

    setSaving(true);
    setError(null);
    try {
      if (mode === 'edit' && v) {
        await updateVehicle(token, tenantId, v.id, body);
        navigation.goBack();
      } else {
        const created = await createVehicle(token, tenantId, body);
        navigation.replace('VehicleDetail', { id: created.id, plate: created.plate });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [
    token, tenantId, mode, v, canFin, plate, vin, km, purchaseInvoiceNo, purchasedAt, purchasePrice, notes,
    trafficCompany, trafficPolicyNo, trafficStarts, trafficEnds, cascoCompany, cascoPolicyNo, cascoStarts, cascoEnds,
    inspectionValidUntil, mtvDueOn, damageRecord, accidentRecord, chassisStatus, engineStatus, serviceHistory,
    keyCount, bodyCondition, lastExpertiseAt, lastExpertiseCompany, lastExpertiseReportNo, warrantyExpiresOn, navigation,
  ]);

  return (
    <Screen keyboard>
      <ErrorBanner message={error} />

      <Card style={{ gap: spacing.md }}>
        <Text style={styles.sectionTitle}>Genel bilgiler</Text>
        <LabeledInput label="Plaka *" value={plate} onChangeText={setPlate} placeholder="34 ABC 123" autoCapitalize="characters" />
        <LabeledInput label="Şasi (VIN)" value={vin} onChangeText={setVin} placeholder="—" autoCapitalize="characters" />
        <LabeledInput label="KM" value={km} onChangeText={setKm} placeholder="0" keyboardType="number-pad" />
        <LabeledInput label="Alış fatura no" value={purchaseInvoiceNo} onChangeText={setPurchaseInvoiceNo} placeholder="—" />
        <LabeledInput label="Alış tarihi (YYYY-AA-GG)" value={purchasedAt} onChangeText={setPurchasedAt} placeholder="—" />
        {canFin ? (
          <LabeledInput
            label={mode === 'create' ? 'Alış fiyatı (₺) *' : 'Alış fiyatı (₺)'}
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            placeholder="0"
            keyboardType="decimal-pad"
          />
        ) : null}
        <LabeledInput label="Notlar" value={notes} onChangeText={setNotes} placeholder="—" multiline />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text style={styles.sectionTitle}>Trafik sigortası</Text>
        <LabeledInput label="Şirket" value={trafficCompany} onChangeText={setTrafficCompany} placeholder="—" />
        <LabeledInput label="Poliçe no" value={trafficPolicyNo} onChangeText={setTrafficPolicyNo} placeholder="—" />
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <LabeledInput label="Başlangıç" value={trafficStarts} onChangeText={setTrafficStarts} placeholder="YYYY-AA-GG" />
          </View>
          <View style={{ flex: 1 }}>
            <LabeledInput label="Bitiş" value={trafficEnds} onChangeText={setTrafficEnds} placeholder="YYYY-AA-GG" />
          </View>
        </View>
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text style={styles.sectionTitle}>Kasko</Text>
        <LabeledInput label="Şirket" value={cascoCompany} onChangeText={setCascoCompany} placeholder="—" />
        <LabeledInput label="Poliçe no" value={cascoPolicyNo} onChangeText={setCascoPolicyNo} placeholder="—" />
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <LabeledInput label="Başlangıç" value={cascoStarts} onChangeText={setCascoStarts} placeholder="YYYY-AA-GG" />
          </View>
          <View style={{ flex: 1 }}>
            <LabeledInput label="Bitiş" value={cascoEnds} onChangeText={setCascoEnds} placeholder="YYYY-AA-GG" />
          </View>
        </View>
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text style={styles.sectionTitle}>Muayene & vergi</Text>
        <LabeledInput label="Muayene bitişi" value={inspectionValidUntil} onChangeText={setInspectionValidUntil} placeholder="YYYY-AA-GG" />
        <LabeledInput label="MTV hatırlatma" value={mtvDueOn} onChangeText={setMtvDueOn} placeholder="YYYY-AA-GG" />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text style={styles.sectionTitle}>Hasar & durum</Text>
        <LabeledInput label="Tramer / hasar tutarı (₺)" value={damageRecord} onChangeText={setDamageRecord} placeholder="0" keyboardType="decimal-pad" />
        <EnumPicker label="Kaza kaydı" value={accidentRecord} options={VEHICLE_ACCIDENT_LABELS} onChange={setAccidentRecord} />
        <EnumPicker label="Şasi durumu" value={chassisStatus} options={VEHICLE_CHASSIS_LABELS} onChange={setChassisStatus} />
        <EnumPicker label="Motor durumu" value={engineStatus} options={VEHICLE_ENGINE_LABELS} onChange={setEngineStatus} />
        <EnumPicker label="Servis geçmişi" value={serviceHistory} options={VEHICLE_SERVICE_HISTORY_LABELS} onChange={setServiceHistory} />
        <LabeledInput label="Anahtar sayısı" value={keyCount} onChangeText={setKeyCount} placeholder="0" keyboardType="number-pad" />
        <LabeledInput label="Son ekspertiz tarihi" value={lastExpertiseAt} onChangeText={setLastExpertiseAt} placeholder="YYYY-AA-GG" />
        <LabeledInput label="Ekspertiz firması" value={lastExpertiseCompany} onChangeText={setLastExpertiseCompany} placeholder="—" />
        <LabeledInput label="Ekspertiz rapor no" value={lastExpertiseReportNo} onChangeText={setLastExpertiseReportNo} placeholder="—" />
        <LabeledInput label="Garanti bitiş tarihi" value={warrantyExpiresOn} onChangeText={setWarrantyExpiresOn} placeholder="YYYY-AA-GG" />
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text style={styles.sectionTitle}>Hasar & boya haritası</Text>
        {VEHICLE_BODY_PANELS.map((p) => (
          <EnumPicker
            key={p.key}
            label={p.label}
            value={bodyCondition[p.key] ?? 'original'}
            options={VEHICLE_BODY_STATE_LABELS}
            onChange={(val) => setBodyCondition((prev) => ({ ...prev, [p.key]: val }))}
          />
        ))}
      </Card>

      <PrimaryButton
        title={mode === 'edit' ? 'Değişiklikleri kaydet' : 'Aracı ekle'}
        onPress={submit}
        busy={saving}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { ...typography.overline, color: palette.textMuted },
  row2: { flexDirection: 'row', gap: spacing.md },
});
