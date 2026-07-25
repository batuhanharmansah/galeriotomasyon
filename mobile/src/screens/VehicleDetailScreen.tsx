import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { ErrorBanner } from '../components/ErrorBanner';
import { KpiCard } from '../components/KpiCard';
import { listDivider } from '../components/ListRow';
import { PhotoViewer } from '../components/PhotoViewer';
import { formatInt, formatMoney } from '../components/MoneyText';
import { useAuth } from '../auth/AuthContext';
import {
  createVehicleMaintenance,
  deleteVehicle,
  deleteVehicleDocument,
  deleteVehicleMaintenance,
  deleteVehiclePhoto,
  disableVehicleShare,
  enableVehicleShare,
  getVehicle,
  updateVehicleMaintenance,
  uploadVehicleDocuments,
  uploadVehiclePhotos,
  type Vehicle,
  type VehicleDetailResponse,
  type VehicleDocument,
  type VehicleExpense,
  type VehicleMaintenance,
  type VehiclePhoto,
  type VehicleSaleOnVehicle,
  type VehicleShareInfo,
} from '../api';
import {
  PAYMENT_METHOD_LABELS,
  VEHICLE_ACCIDENT_LABELS,
  VEHICLE_BODY_PANELS,
  VEHICLE_BODY_STATE_LABELS,
  VEHICLE_CHASSIS_LABELS,
  VEHICLE_ENGINE_LABELS,
  VEHICLE_MAINTENANCE_TYPE_LABELS,
  VEHICLE_SERVICE_HISTORY_LABELS,
  VEHICLE_SERVICE_TYPE_LABELS,
  VEHICLE_STATUS_BADGE,
  VEHICLE_STATUS_LABELS,
  labelOf,
} from '../labels';
import type { VehiclesScreenProps } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Props = VehiclesScreenProps<'VehicleDetail'>;

export function VehicleDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('vehicles.manage');

  const [data, setData] = useState<VehicleDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [sharePending, setSharePending] = useState(false);
  const [maintenanceModalOpen, setMaintenanceModalOpen] = useState(false);
  const [editingMaintenance, setEditingMaintenance] = useState<VehicleMaintenance | null>(null);
  const [deletingVehicle, setDeletingVehicle] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadingDocuments, setUploadingDocuments] = useState(false);

  const openViewer = useCallback((idx: number) => {
    setViewerIndex(idx);
    setViewerOpen(true);
  }, []);

  const share = data?.share ?? null;

  const updateShare = useCallback(
    (info: VehicleShareInfo) => {
      setData((prev) => (prev ? { ...prev, share: info } : prev));
    },
    [],
  );

  const handleEnableShare = useCallback(
    async (rotate = false) => {
      if (!token || !tenantId) return;
      setSharePending(true);
      try {
        const info = await enableVehicleShare(token, tenantId, id, { rotate });
        updateShare(info);
      } catch (e) {
        Alert.alert('Paylaşım', e instanceof Error ? e.message : 'Paylaşım açılamadı.');
      } finally {
        setSharePending(false);
      }
    },
    [token, tenantId, id, updateShare],
  );

  const handleDisableShare = useCallback(() => {
    if (!token || !tenantId) return;
    Alert.alert(
      'Paylaşımı kapat',
      'Bağlantı iptal edilsin mi? Link artık çalışmayacak.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Kapat',
          style: 'destructive',
          onPress: async () => {
            setSharePending(true);
            try {
              const info = await disableVehicleShare(token, tenantId, id);
              updateShare(info);
            } catch (e) {
              Alert.alert('Paylaşım', e instanceof Error ? e.message : 'Kapatılamadı.');
            } finally {
              setSharePending(false);
            }
          },
        },
      ],
    );
  }, [token, tenantId, id, updateShare]);

  const handleRotateShare = useCallback(() => {
    Alert.alert(
      'Bağlantıyı yenile',
      'Yeni bir link oluşturulacak ve eski link çalışmayacak. Devam edilsin mi?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Yenile', onPress: () => void handleEnableShare(true) },
      ],
    );
  }, [handleEnableShare]);

  const handleNativeShare = useCallback(
    async (url: string, plate?: string | null) => {
      try {
        await Share.share({
          url,
          message: `${plate ? `${plate} — ` : ''}Aracın detaylarını inceleyebilirsiniz: ${url}`,
          title: plate ? `Araç bilgileri: ${plate}` : 'Araç bilgileri',
        });
      } catch {
        // Kullanıcı iptal etti
      }
    },
    [],
  );

  const handleCopyLink = useCallback(async (url: string) => {
    try {
      await Clipboard.setStringAsync(url);
      Alert.alert('Kopyalandı', 'Bağlantı panoya kopyalandı.');
    } catch {
      Alert.alert('Hata', 'Bağlantı kopyalanamadı.');
    }
  }, []);

  const onShareButton = useCallback(async () => {
    if (!data) return;
    if (share?.enabled && share.url) {
      setShareOpen(true);
      return;
    }
    await handleEnableShare(false);
    setShareOpen(true);
  }, [data, share, handleEnableShare]);

  const load = useCallback(
    async (mode: 'init' | 'refresh' = 'init') => {
      if (!token || !tenantId) return;
      if (mode === 'init') setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const res = await getVehicle(token, tenantId, id);
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Araç detayı yüklenemedi.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, tenantId, id],
  );

  useEffect(() => {
    void load('init');
  }, [load]);

  const onRefresh = useCallback(() => {
    void load('refresh');
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      // İlk mount zaten yukarıdaki useEffect ile yükleniyor; bu sadece
      // düzenleme/fotoğraf ekranından geri dönüşte tazelemek için.
      if (data) void load('refresh');
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]),
  );

  if (loading && !data) {
    return (
      <Screen>
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen refreshing={refreshing} onRefresh={onRefresh}>
        <ErrorBanner message={error} />
        <Card>
          <Text style={styles.muted}>Araç bulunamadı.</Text>
        </Card>
      </Screen>
    );
  }

  const v = data.vehicle;
  const badge = VEHICLE_STATUS_BADGE[v.status] ?? { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1' };
  const photos = v.photos ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <ErrorBanner message={error} />

      <View style={styles.heroHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.plate} numberOfLines={1}>
            {v.plate || '—'}
          </Text>
          <Text style={styles.heroSub} numberOfLines={1}>
            {v.vin ? `VIN ${v.vin}` : 'VIN bilgisi yok'}
            {v.km != null ? ` · ${formatInt(v.km)} km` : ''}
          </Text>
        </View>
        <Badge label={labelOf(VEHICLE_STATUS_LABELS, v.status)} bg={badge.bg} fg={badge.fg} />
      </View>

      <View style={styles.toolbar}>
        {canManage ? (
          <Pressable
            onPress={() => navigation.navigate('VehicleForm', { mode: 'edit', vehicle: v })}
            accessibilityRole="button"
            accessibilityLabel="Aracı düzenle"
            style={({ pressed }) => [styles.shareBtn, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="create-outline" size={16} color={palette.textStrong} />
            <Text style={styles.shareBtnText}>Düzenle</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={onShareButton}
          disabled={sharePending}
          accessibilityRole="button"
          accessibilityLabel={share?.enabled ? 'Paylaşımı yönet' : 'Aracı paylaş'}
          style={({ pressed }) => [
            styles.shareBtn,
            share?.enabled ? styles.shareBtnActive : null,
            (pressed || sharePending) && { opacity: 0.75 },
          ]}
        >
          {sharePending ? (
            <ActivityIndicator color={palette.textStrong} size="small" />
          ) : (
            <Ionicons
              name={share?.enabled ? 'link' : 'share-outline'}
              size={16}
              color={palette.textStrong}
            />
          )}
          <Text style={styles.shareBtnText}>
            {share?.enabled ? 'Paylaşımı yönet' : 'Paylaş'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.kpiRow}>
        <View style={styles.kpiCell}>
          <KpiCard label="Alış" value={v.purchase_price ?? null} variant="kpiPrimary" />
        </View>
        <View style={styles.kpiCell}>
          <KpiCard label="Satış" value={v.sale_price ?? null} variant="kpiInfo" />
        </View>
      </View>
      <View style={styles.kpiRow}>
        <View style={styles.kpiCell}>
          <KpiCard
            label="Masraf toplamı"
            value={data.expense_total ?? null}
            variant="kpiDanger"
          />
        </View>
        <View style={styles.kpiCell}>
          <KpiCard
            label="Tahmini kâr"
            value={data.computed_profit ?? null}
            variant={Number(data.computed_profit ?? 0) >= 0 ? 'kpiSuccess' : 'kpiDanger'}
          />
        </View>
      </View>

      <GeneralCard v={v} />
      <InsuranceCard
        title="Trafik sigortası"
        iconName="shield-checkmark-outline"
        company={v.traffic_insurance_company}
        policyNo={v.traffic_insurance_policy_no}
        startsOn={v.traffic_insurance_starts_on}
        endsOn={v.traffic_insurance_ends_on}
      />
      <InsuranceCard
        title="Kasko"
        iconName="shield-half-outline"
        company={v.casco_company}
        policyNo={v.casco_policy_no}
        startsOn={v.casco_starts_on}
        endsOn={v.casco_ends_on}
      />
      <RemindersCard
        inspectionValidUntil={v.inspection_valid_until}
        mtvDueOn={v.motor_vehicle_tax_due_on}
      />

      {v.notes ? (
        <Card>
          <SectionTitle icon="document-text-outline" title="Notlar" />
          <Text style={styles.notes}>{v.notes}</Text>
        </Card>
      ) : null}

      <ConditionCard vehicle={v} />
      <MaintenanceCard
        records={v.maintenance_records ?? []}
        totalCost={data.maintenance_total ?? null}
        canManage={canManage}
        onAdd={() => {
          setEditingMaintenance(null);
          setMaintenanceModalOpen(true);
        }}
        onEdit={(m) => {
          setEditingMaintenance(m);
          setMaintenanceModalOpen(true);
        }}
        onDelete={async (mid) => {
          if (!token || !tenantId) return;
          try {
            await deleteVehicleMaintenance(token, tenantId, id, mid);
            await load('refresh');
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Kayıt silinemedi.');
          }
        }}
      />
      <SaleCard sale={v.sale ?? null} />
      <ExpensesCard expenses={v.expenses ?? []} total={data.expense_total ?? null} />
      <PhotosCard
        photos={photos}
        onOpen={openViewer}
        canManage={canManage}
        uploading={uploadingPhotos}
        onAddPhotos={async () => {
          if (!token || !tenantId) return;
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) {
            Alert.alert('İzin gerekli', 'Fotoğraf eklemek için galeri erişim izni vermelisiniz.');
            return;
          }
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            quality: 0.85,
          });
          if (result.canceled || result.assets.length === 0) return;
          setUploadingPhotos(true);
          try {
            const files = result.assets.map((a, idx) => ({
              uri: a.uri,
              name: a.fileName || `photo_${Date.now()}_${idx}.jpg`,
              type: a.mimeType || 'image/jpeg',
            }));
            await uploadVehiclePhotos(token, tenantId, id, files);
            await load('refresh');
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Fotoğraf yüklenemedi.');
          } finally {
            setUploadingPhotos(false);
          }
        }}
        onDeletePhoto={(photoId) => {
          if (!token || !tenantId) return;
          Alert.alert('Sil', 'Bu fotoğraf silinsin mi?', [
            { text: 'Vazgeç', style: 'cancel' },
            {
              text: 'Sil',
              style: 'destructive',
              onPress: async () => {
                try {
                  await deleteVehiclePhoto(token, tenantId, id, photoId);
                  await load('refresh');
                } catch (e) {
                  Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
                }
              },
            },
          ]);
        }}
      />

      <DocumentsCard
        documents={v.documents ?? []}
        canManage={canManage}
        uploading={uploadingDocuments}
        onAddDocuments={async () => {
          if (!token || !tenantId) return;
          try {
            const result = await DocumentPicker.getDocumentAsync({
              type: ['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif'],
              multiple: true,
              copyToCacheDirectory: true,
            });
            if (result.canceled || result.assets.length === 0) return;
            setUploadingDocuments(true);
            const files = result.assets.map((a) => ({
              uri: a.uri,
              name: a.name,
              type: a.mimeType || 'application/octet-stream',
            }));
            await uploadVehicleDocuments(token, tenantId, id, files);
            await load('refresh');
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Belge yüklenemedi.');
          } finally {
            setUploadingDocuments(false);
          }
        }}
        onOpenDocument={(url) => void Linking.openURL(url)}
        onDeleteDocument={(docId) => {
          if (!token || !tenantId) return;
          Alert.alert('Sil', 'Bu belge silinsin mi?', [
            { text: 'Vazgeç', style: 'cancel' },
            {
              text: 'Sil',
              style: 'destructive',
              onPress: async () => {
                try {
                  await deleteVehicleDocument(token, tenantId, id, docId);
                  await load('refresh');
                } catch (e) {
                  Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
                }
              },
            },
          ]);
        }}
      />

      {canManage ? (
        <Pressable
          onPress={() => {
            Alert.alert('Aracı sil', `${v.plate || 'Bu araç'} silinsin mi? Bu işlem geri alınamaz.`, [
              { text: 'Vazgeç', style: 'cancel' },
              {
                text: 'Sil',
                style: 'destructive',
                onPress: async () => {
                  if (!token || !tenantId) return;
                  setDeletingVehicle(true);
                  try {
                    await deleteVehicle(token, tenantId, id);
                    navigation.goBack();
                  } catch (e) {
                    Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
                    setDeletingVehicle(false);
                  }
                },
              },
            ]);
          }}
          disabled={deletingVehicle}
          style={({ pressed }) => [shareStyles.danger, (pressed || deletingVehicle) && { opacity: 0.7 }]}
        >
          {deletingVehicle ? (
            <ActivityIndicator color="#fca5a5" size="small" />
          ) : (
            <Text style={shareStyles.dangerText}>Aracı sil</Text>
          )}
        </Pressable>
      ) : null}

      <MaintenanceFormModal
        visible={maintenanceModalOpen}
        editing={editingMaintenance}
        canSeeFinance={hasPermission('financials.view')}
        onClose={() => setMaintenanceModalOpen(false)}
        onSave={async (body) => {
          if (!token || !tenantId) return;
          try {
            if (editingMaintenance) {
              await updateVehicleMaintenance(token, tenantId, id, editingMaintenance.id, body);
            } else {
              await createVehicleMaintenance(token, tenantId, id, body);
            }
            setMaintenanceModalOpen(false);
            setEditingMaintenance(null);
            await load('refresh');
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Kayıt kaydedilemedi.');
          }
        }}
      />

      <PhotoViewer
        visible={viewerOpen}
        photos={photos.map((p) => ({ url: p.url, name: p.original_name ?? null }))}
        initialIndex={viewerIndex}
        onClose={() => setViewerOpen(false)}
      />

      <ShareModal
        visible={shareOpen}
        share={share}
        plate={v.plate}
        pending={sharePending}
        canManage={hasPermission('vehicles.manage')}
        onClose={() => setShareOpen(false)}
        onCopy={handleCopyLink}
        onShare={handleNativeShare}
        onRotate={handleRotateShare}
        onDisable={handleDisableShare}
        onEnable={() => void handleEnableShare(false)}
      />
    </Screen>
  );
}

function ShareModal({
  visible,
  share,
  plate,
  pending,
  canManage,
  onClose,
  onCopy,
  onShare,
  onRotate,
  onDisable,
  onEnable,
}: {
  visible: boolean;
  share: VehicleShareInfo | null;
  plate?: string | null;
  pending: boolean;
  canManage: boolean;
  onClose: () => void;
  onCopy: (url: string) => void | Promise<void>;
  onShare: (url: string, plate?: string | null) => void | Promise<void>;
  onRotate: () => void;
  onDisable: () => void;
  onEnable: () => void;
}) {
  const enabled = !!(share && share.enabled && share.url);
  const url = share?.url ?? '';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={shareStyles.backdrop} onPress={onClose}>
        <Pressable style={shareStyles.sheet} onPress={() => { /* swallow */ }}>
          <View style={shareStyles.header}>
            <Text style={shareStyles.title}>Aracı paylaş</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Kapat">
              <Ionicons name="close" size={22} color={palette.textStrong} />
            </Pressable>
          </View>
          <Text style={shareStyles.hint}>
            Bağlantıyı paylaştığınız kişiler giriş yapmadan aracın genel bilgilerini ve fotoğraflarını görebilir. Alış fiyatı, giderler ve satış bilgileri paylaşılmaz.
          </Text>

          {enabled ? (
            <>
              <View style={shareStyles.urlBox}>
                <Text style={shareStyles.url} numberOfLines={2}>
                  {url}
                </Text>
              </View>
              <View style={shareStyles.actionRow}>
                <Pressable
                  onPress={() => void onShare(url, plate)}
                  style={({ pressed }) => [shareStyles.primary, pressed && { opacity: 0.8 }]}
                >
                  <Ionicons name="share-social" size={18} color="#fff" />
                  <Text style={shareStyles.primaryText}>Paylaş</Text>
                </Pressable>
                <Pressable
                  onPress={() => void onCopy(url)}
                  style={({ pressed }) => [shareStyles.secondary, pressed && { opacity: 0.8 }]}
                >
                  <Ionicons name="copy-outline" size={18} color={palette.textStrong} />
                  <Text style={shareStyles.secondaryText}>Kopyala</Text>
                </Pressable>
              </View>
              <View style={shareStyles.actionRow}>
                <Pressable
                  onPress={() => void Linking.openURL(url)}
                  style={({ pressed }) => [shareStyles.secondary, pressed && { opacity: 0.8 }]}
                >
                  <Ionicons name="open-outline" size={18} color={palette.textStrong} />
                  <Text style={shareStyles.secondaryText}>Önizle</Text>
                </Pressable>
                {canManage ? (
                  <Pressable
                    onPress={onRotate}
                    disabled={pending}
                    style={({ pressed }) => [
                      shareStyles.secondary,
                      (pressed || pending) && { opacity: 0.7 },
                    ]}
                  >
                    <Ionicons name="refresh" size={18} color={palette.textStrong} />
                    <Text style={shareStyles.secondaryText}>Yenile</Text>
                  </Pressable>
                ) : null}
              </View>
              {canManage ? (
                <Pressable
                  onPress={onDisable}
                  disabled={pending}
                  style={({ pressed }) => [
                    shareStyles.danger,
                    (pressed || pending) && { opacity: 0.7 },
                  ]}
                >
                  <Text style={shareStyles.dangerText}>Paylaşımı kapat</Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <>
              <Text style={shareStyles.emptyText}>
                Bu araç için henüz paylaşım bağlantısı oluşturulmadı.
              </Text>
              {canManage ? (
                <Pressable
                  onPress={onEnable}
                  disabled={pending}
                  style={({ pressed }) => [
                    shareStyles.primary,
                    (pressed || pending) && { opacity: 0.75 },
                  ]}
                >
                  {pending ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="link" size={18} color="#fff" />
                      <Text style={shareStyles.primaryText}>Paylaşımı aç</Text>
                    </>
                  )}
                </Pressable>
              ) : (
                <Text style={shareStyles.emptyText}>
                  Paylaşımı açmak için yöneticiyle iletişime geçin.
                </Text>
              )}
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function GeneralCard({ v }: { v: Vehicle }) {
  return (
    <Card>
      <SectionTitle icon="car-outline" title="Genel bilgiler" />
      <View style={styles.fieldGrid}>
        <Field label="Plaka" value={v.plate} />
        <Field label="Şasi (VIN)" value={v.vin ?? null} />
        <Field label="KM" value={v.km != null ? formatInt(v.km) : null} />
        <Field label="Alış fatura no" value={v.purchase_invoice_no ?? null} />
        <Field label="Alış tarihi" value={formatDate(v.purchased_at)} />
        <Field label="Satış tarihi" value={formatDate(v.sold_at)} />
      </View>
    </Card>
  );
}

function InsuranceCard({
  title,
  iconName,
  company,
  policyNo,
  startsOn,
  endsOn,
}: {
  title: string;
  iconName: keyof typeof Ionicons.glyphMap;
  company?: string | null;
  policyNo?: string | null;
  startsOn?: string | null;
  endsOn?: string | null;
}) {
  return (
    <Card>
      <SectionTitle icon={iconName} title={title} />
      <View style={styles.fieldGrid}>
        <Field label="Şirket" value={company ?? null} />
        <Field label="Poliçe no" value={policyNo ?? null} />
        <Field label="Başlangıç" value={formatDate(startsOn)} />
        <Field label="Bitiş" value={formatDate(endsOn)} />
      </View>
      <View style={{ marginTop: spacing.sm }}>
        <ExpiryBadge endsOn={endsOn} />
      </View>
    </Card>
  );
}

function RemindersCard({
  inspectionValidUntil,
  mtvDueOn,
}: {
  inspectionValidUntil?: string | null;
  mtvDueOn?: string | null;
}) {
  return (
    <Card>
      <SectionTitle icon="alarm-outline" title="Muayene & vergi" />
      <View style={styles.fieldGrid}>
        <Field label="Muayene bitişi" value={formatDate(inspectionValidUntil)} />
        <Field label="MTV hatırlatma" value={formatDate(mtvDueOn)} />
      </View>
      <View style={{ marginTop: spacing.sm, flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        <ExpiryBadge endsOn={inspectionValidUntil} label="Muayene" />
        <ExpiryBadge endsOn={mtvDueOn} label="MTV" />
      </View>
    </Card>
  );
}

function SaleCard({ sale }: { sale: VehicleSaleOnVehicle | null }) {
  return (
    <Card>
      <SectionTitle icon="pricetag-outline" title="Satış bilgisi" />
      {sale ? (
        <View style={styles.fieldGrid}>
          <Field label="Müşteri" value={sale.contact?.name ?? null} />
          <Field label="Fatura no" value={sale.sale_invoice_no ?? null} />
          <Field
            label="Tutar"
            value={sale.sale_price != null ? `${formatMoney(sale.sale_price)} ₺` : null}
            numeric
          />
          <Field label="Satış tarihi" value={formatDateTime(sale.sold_at)} />
          <Field
            label="Ödeme"
            value={sale.payment_method ? labelOf(PAYMENT_METHOD_LABELS, sale.payment_method) : null}
          />
          <Field label="Kasa/Banka" value={sale.treasury_account?.name ?? null} />
          {sale.contact?.phone ? (
            <PhoneField label="Telefon" phone={sale.contact.phone} />
          ) : null}
        </View>
      ) : (
        <Text style={styles.muted}>Bu araç için satış kaydı yok.</Text>
      )}
      {sale?.notes ? (
        <View style={{ marginTop: spacing.sm }}>
          <Text style={styles.fieldLabel}>Satış notu</Text>
          <Text style={styles.notes}>{sale.notes}</Text>
        </View>
      ) : null}
    </Card>
  );
}

function ExpensesCard({
  expenses,
  total,
}: {
  expenses: VehicleExpense[];
  total: number | null;
}) {
  return (
    <Card padded={false}>
      <View style={styles.cardPad}>
        <SectionTitle
          icon="wallet-outline"
          title={`Masraflar (${expenses.length})`}
          right={
            total != null ? (
              <Text style={styles.totalRight}>Toplam {formatMoney(total)} ₺</Text>
            ) : null
          }
        />
      </View>
      {expenses.length === 0 ? (
        <View style={styles.cardPad}>
          <Text style={styles.muted}>Bu araca ait masraf kaydı yok.</Text>
        </View>
      ) : (
        expenses.map((e, idx) => (
          <View key={e.id}>
            <ExpenseRow e={e} />
            {idx < expenses.length - 1 ? <View style={listDivider} /> : null}
          </View>
        ))
      )}
    </Card>
  );
}

function ExpenseRow({ e }: { e: VehicleExpense }) {
  return (
    <View style={styles.expenseRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.expenseTitle} numberOfLines={1}>
          {e.category?.name ?? 'Kategori yok'}
        </Text>
        <Text style={styles.expenseSub} numberOfLines={2}>
          {[formatDate(e.occurred_at), e.treasury_account?.name, e.description]
            .filter(Boolean)
            .join(' · ') || '—'}
        </Text>
      </View>
      <Text style={styles.expenseAmount}>
        {e.amount != null ? `${formatMoney(e.amount)} ₺` : '—'}
      </Text>
    </View>
  );
}

function ConditionCard({ vehicle }: { vehicle: Vehicle }) {
  const bc = (vehicle.body_condition && typeof vehicle.body_condition === 'object') ? vehicle.body_condition : {};
  const painted = Number(vehicle.painted_parts_count ?? 0);
  const changed = Number(vehicle.changed_parts_count ?? 0);

  const accidentTone = vehicle.accident_record === 'none'
    ? 'ok'
    : vehicle.accident_record === 'minor'
      ? 'warn'
      : vehicle.accident_record === 'major'
        ? 'danger'
        : 'neutral';
  const paintedTone = painted === 0 ? 'ok' : painted <= 3 ? 'warn' : 'danger';
  const changedTone = changed === 0 ? 'ok' : 'danger';

  return (
    <Card>
      <SectionTitle icon="warning-outline" title="Hasar & boya" />
      <View style={conditionStyles.grid}>
        <ConditionStat label="Boyalı parça" value={String(painted)} tone={paintedTone} />
        <ConditionStat label="Değişen parça" value={String(changed)} tone={changedTone} />
        <ConditionStat
          label="Kaza kaydı"
          value={labelOf(VEHICLE_ACCIDENT_LABELS, vehicle.accident_record)}
          tone={accidentTone}
        />
        <ConditionStat
          label="Tramer / hasar"
          value={vehicle.damage_record != null ? `${formatMoney(vehicle.damage_record)} ₺` : '—'}
          tone="neutral"
        />
        <ConditionStat
          label="Şasi"
          value={labelOf(VEHICLE_CHASSIS_LABELS, vehicle.chassis_status)}
          tone="neutral"
        />
        <ConditionStat
          label="Motor"
          value={labelOf(VEHICLE_ENGINE_LABELS, vehicle.engine_status)}
          tone="neutral"
        />
        <ConditionStat
          label="Servis geçmişi"
          value={labelOf(VEHICLE_SERVICE_HISTORY_LABELS, vehicle.service_history)}
          tone="neutral"
        />
        <ConditionStat
          label="Anahtar"
          value={vehicle.key_count != null ? String(vehicle.key_count) : '—'}
          tone="neutral"
        />
      </View>
      {(vehicle.last_expertise_company || vehicle.last_expertise_report_no || vehicle.last_expertise_at) ? (
        <Text style={conditionStyles.expMeta}>
          Son ekspertiz: {formatDate(vehicle.last_expertise_at) ?? '—'}
          {vehicle.last_expertise_company ? ` · ${vehicle.last_expertise_company}` : ''}
          {vehicle.last_expertise_report_no ? ` · Rapor ${vehicle.last_expertise_report_no}` : ''}
        </Text>
      ) : null}
      <View style={{ height: spacing.sm }} />
      <View style={conditionStyles.panelGrid}>
        {VEHICLE_BODY_PANELS.map(({ key, label }) => {
          const state = (bc as Record<string, string>)[key] || 'original';
          const pal = bodyStatePalette(state);
          return (
            <View key={key} style={conditionStyles.panelRow}>
              <Text style={conditionStyles.panelName} numberOfLines={1}>{label}</Text>
              <View style={[conditionStyles.panelChip, { backgroundColor: pal.bg }]}>
                <Text style={[conditionStyles.panelChipText, { color: pal.fg }]}>
                  {labelOf(VEHICLE_BODY_STATE_LABELS, state)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function ConditionStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'ok' | 'warn' | 'danger' | 'neutral';
}) {
  const toneColor =
    tone === 'ok' ? '#34d399'
      : tone === 'warn' ? '#fbbf24'
        : tone === 'danger' ? '#fca5a5'
          : palette.textStrong;
  return (
    <View style={conditionStyles.stat}>
      <Text style={conditionStyles.statLabel}>{label}</Text>
      <Text style={[conditionStyles.statValue, { color: toneColor }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function bodyStatePalette(state: string): { bg: string; fg: string } {
  switch (state) {
    case 'original': return { bg: 'rgba(34,211,165,0.18)', fg: '#34d399' };
    case 'painted': return { bg: 'rgba(245,158,11,0.2)', fg: '#fbbf24' };
    case 'local_paint': return { bg: 'rgba(251,191,36,0.22)', fg: '#fcd34d' };
    case 'replaced': return { bg: 'rgba(248,113,113,0.2)', fg: '#fca5a5' };
    case 'damaged': return { bg: 'rgba(220,38,38,0.28)', fg: '#fca5a5' };
    default: return { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1' };
  }
}

function MaintenanceCard({
  records,
  totalCost,
  canManage,
  onAdd,
  onEdit,
  onDelete,
}: {
  records: VehicleMaintenance[];
  totalCost: number | null;
  canManage: boolean;
  onAdd: () => void;
  onEdit: (m: VehicleMaintenance) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <Card padded={false}>
      <View style={styles.cardPad}>
        <SectionTitle
          icon="construct-outline"
          title={`Bakım geçmişi (${records.length})`}
          right={
            canManage ? (
              <Pressable
                onPress={onAdd}
                accessibilityRole="button"
                accessibilityLabel="Bakım ekle"
                style={({ pressed }) => [conditionStyles.addBtn, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name="add" size={16} color={palette.textStrong} />
                <Text style={conditionStyles.addBtnText}>Ekle</Text>
              </Pressable>
            ) : totalCost != null ? (
              <Text style={styles.totalRight}>Toplam {formatMoney(totalCost)} ₺</Text>
            ) : null
          }
        />
        {totalCost != null && canManage ? (
          <Text style={[styles.totalRight, { marginTop: 4 }]}>Toplam {formatMoney(totalCost)} ₺</Text>
        ) : null}
      </View>
      {records.length === 0 ? (
        <View style={styles.cardPad}>
          <Text style={styles.muted}>Bu araç için bakım kaydı yok.</Text>
        </View>
      ) : (
        records.map((m, idx) => (
          <View key={m.id}>
            <MaintenanceRow m={m} canManage={canManage} onEdit={() => onEdit(m)} onDelete={() => onDelete(m.id)} />
            {idx < records.length - 1 ? <View style={listDivider} /> : null}
          </View>
        ))
      )}
    </Card>
  );
}

function MaintenanceRow({
  m,
  canManage,
  onEdit,
  onDelete,
}: {
  m: VehicleMaintenance;
  canManage: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const mtype = labelOf(VEHICLE_MAINTENANCE_TYPE_LABELS, m.maintenance_type ?? null);
  const stype = m.service_type ? labelOf(VEHICLE_SERVICE_TYPE_LABELS, m.service_type) : '';

  return (
    <View style={conditionStyles.maintRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={conditionStyles.maintHead}>
          <Text style={conditionStyles.maintDate}>{formatDate(m.performed_at) ?? '—'}</Text>
          <View style={conditionStyles.maintTypeChip}>
            <Text style={conditionStyles.maintTypeText}>{mtype}</Text>
          </View>
          {m.km != null ? (
            <Text style={styles.muted}>{formatInt(Number(m.km))} km</Text>
          ) : null}
        </View>
        <Text style={conditionStyles.maintService} numberOfLines={1}>
          {m.service_name}{stype ? ` · ${stype}` : ''}
        </Text>
        {m.description ? (
          <Text style={styles.expenseSub} numberOfLines={3}>{m.description}</Text>
        ) : null}
        {(m.invoice_no || m.treasury_account) ? (
          <Text style={styles.muted} numberOfLines={1}>
            {m.invoice_no ? `Fatura: ${m.invoice_no}` : ''}
            {m.invoice_no && m.treasury_account ? ' · ' : ''}
            {m.treasury_account ? `Kasa: ${m.treasury_account.name}` : ''}
          </Text>
        ) : null}
        {(m.next_service_due_at || m.next_service_due_km) ? (
          <View style={conditionStyles.nextPill}>
            <Ionicons name="time-outline" size={12} color="#fbbf24" />
            <Text style={conditionStyles.nextPillText}>
              Sonraki: {formatDate(m.next_service_due_at) ?? '—'}
              {m.next_service_due_km ? ` / ${formatInt(Number(m.next_service_due_km))} km` : ''}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        {m.cost != null ? (
          <Text style={conditionStyles.maintCost}>{formatMoney(m.cost)} ₺</Text>
        ) : null}
        {canManage ? (
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Pressable onPress={onEdit} accessibilityLabel="Bakım kaydını düzenle" hitSlop={8}>
              <Ionicons name="create-outline" size={18} color={palette.textMuted} />
            </Pressable>
            <Pressable
              onPress={() => {
                Alert.alert('Sil', 'Bu bakım kaydı silinsin mi?', [
                  { text: 'Vazgeç', style: 'cancel' },
                  { text: 'Sil', style: 'destructive', onPress: onDelete },
                ]);
              }}
              accessibilityLabel="Bakım kaydını sil"
              hitSlop={8}
            >
              <Ionicons name="trash-outline" size={18} color="#fca5a5" />
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function MaintenanceFormModal({
  visible,
  editing,
  canSeeFinance,
  onClose,
  onSave,
}: {
  visible: boolean;
  editing?: VehicleMaintenance | null;
  canSeeFinance: boolean;
  onClose: () => void;
  onSave: (body: Partial<VehicleMaintenance>) => void | Promise<void>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [serviceName, setServiceName] = useState('');
  const [km, setKm] = useState('');
  const [serviceType, setServiceType] = useState<string>('specialist');
  const [maintenanceType, setMaintenanceType] = useState<string>('periodic');
  const [description, setDescription] = useState('');
  const [cost, setCost] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [nextKm, setNextKm] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDate(editing?.performed_at?.slice(0, 10) ?? today);
    setServiceName(editing?.service_name ?? '');
    setKm(editing?.km != null ? String(editing.km) : '');
    setServiceType(editing?.service_type ?? 'specialist');
    setMaintenanceType(editing?.maintenance_type ?? 'periodic');
    setDescription(editing?.description ?? '');
    setCost(editing?.cost != null ? String(editing.cost) : '');
    setInvoiceNo(editing?.invoice_no ?? '');
    setNextDate(editing?.next_service_due_at?.slice(0, 10) ?? '');
    setNextKm(editing?.next_service_due_km != null ? String(editing.next_service_due_km) : '');
    setSaving(false);
  }, [visible, editing, today]);

  const submit = useCallback(async () => {
    if (!date || !serviceName.trim()) {
      Alert.alert('Eksik bilgi', 'Tarih ve servis adı zorunludur.');
      return;
    }
    const body: Partial<VehicleMaintenance> = {
      performed_at: date,
      service_name: serviceName.trim(),
      service_type: serviceType,
      maintenance_type: maintenanceType,
      description: description.trim() || null,
      invoice_no: invoiceNo.trim() || null,
      next_service_due_at: nextDate || null,
      km: km ? parseInt(km, 10) : null,
      next_service_due_km: nextKm ? parseInt(nextKm, 10) : null,
    };
    if (canSeeFinance && cost) {
      body.cost = parseFloat(cost);
    }
    setSaving(true);
    try {
      await onSave(body);
    } finally {
      setSaving(false);
    }
  }, [date, serviceName, km, serviceType, maintenanceType, description, cost, invoiceNo, nextDate, nextKm, canSeeFinance, onSave]);
  const title = editing ? 'Bakım kaydını düzenle' : 'Yeni bakım kaydı';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={shareStyles.backdrop} onPress={onClose}>
        <Pressable style={[shareStyles.sheet, { maxHeight: '92%' }]} onPress={() => { /* no-op */ }}>
          <View style={shareStyles.header}>
            <Text style={shareStyles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={22} color={palette.textStrong} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.md }}>
            <LabeledInput label="Tarih (YYYY-AA-GG) *" value={date} onChangeText={setDate} placeholder={today} />
            <LabeledInput label="Servis adı *" value={serviceName} onChangeText={setServiceName} placeholder="Örn. Doğuş Oto" />
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <LabeledInput label="KM" value={km} onChangeText={setKm} placeholder="0" keyboardType="number-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <LabeledInput label="Fatura no" value={invoiceNo} onChangeText={setInvoiceNo} placeholder="—" />
              </View>
            </View>
            <EnumPicker
              label="Bakım türü"
              value={maintenanceType}
              options={VEHICLE_MAINTENANCE_TYPE_LABELS}
              onChange={setMaintenanceType}
            />
            <EnumPicker
              label="Servis türü"
              value={serviceType}
              options={VEHICLE_SERVICE_TYPE_LABELS}
              onChange={setServiceType}
            />
            {canSeeFinance ? (
              <LabeledInput label="Maliyet (₺)" value={cost} onChangeText={setCost} placeholder="0" keyboardType="decimal-pad" />
            ) : null}
            <LabeledInput
              label="Yapılan işlemler"
              value={description}
              onChangeText={setDescription}
              placeholder="Periyodik bakım, yağ/filtre değişimi…"
              multiline
            />
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <LabeledInput label="Sonraki bakım (tarih)" value={nextDate} onChangeText={setNextDate} placeholder="YYYY-AA-GG" />
              </View>
              <View style={{ flex: 1 }}>
                <LabeledInput label="Sonraki bakım (km)" value={nextKm} onChangeText={setNextKm} placeholder="0" keyboardType="number-pad" />
              </View>
            </View>
          </ScrollView>
          <View style={[shareStyles.actionRow, { marginTop: spacing.md }]}>
            <Pressable
              onPress={submit}
              disabled={saving}
              style={({ pressed }) => [shareStyles.primary, (pressed || saving) && { opacity: 0.8 }]}
            >
              {saving ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="save-outline" size={18} color="#fff" />}
              <Text style={shareStyles.primaryText}>Kaydet</Text>
            </Pressable>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [shareStyles.secondary, pressed && { opacity: 0.8 }]}
            >
              <Text style={shareStyles.secondaryText}>Vazgeç</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function LabeledInput({
  label,
  multiline,
  ...rest
}: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View>
      <Text style={conditionStyles.inputLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={palette.textMuted}
        style={[conditionStyles.input, multiline && { minHeight: 80, textAlignVertical: 'top' }]}
        multiline={multiline}
        {...rest}
      />
    </View>
  );
}

function EnumPicker({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (v: string) => void;
}) {
  return (
    <View>
      <Text style={conditionStyles.inputLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {Object.entries(options).map(([k, lbl]) => {
          const selected = value === k;
          return (
            <Pressable
              key={k}
              onPress={() => onChange(k)}
              style={({ pressed }) => [
                conditionStyles.pickerChip,
                selected && conditionStyles.pickerChipActive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={[conditionStyles.pickerChipText, selected && conditionStyles.pickerChipTextActive]}>
                {lbl}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function PhotosCard({
  photos,
  onOpen,
  canManage,
  uploading,
  onAddPhotos,
  onDeletePhoto,
}: {
  photos: VehiclePhoto[];
  onOpen: (index: number) => void;
  canManage: boolean;
  uploading: boolean;
  onAddPhotos: () => void | Promise<void>;
  onDeletePhoto: (photoId: number) => void;
}) {
  return (
    <Card padded={false}>
      <View style={styles.cardPad}>
        <SectionTitle
          icon="images-outline"
          title={`Fotoğraflar (${photos.length})`}
          right={
            canManage ? (
              <Pressable
                onPress={onAddPhotos}
                disabled={uploading}
                accessibilityRole="button"
                accessibilityLabel="Fotoğraf ekle"
                style={({ pressed }) => [conditionStyles.addBtn, (pressed || uploading) && { opacity: 0.8 }]}
              >
                {uploading ? (
                  <ActivityIndicator color={palette.textStrong} size="small" />
                ) : (
                  <Ionicons name="add" size={16} color={palette.textStrong} />
                )}
                <Text style={conditionStyles.addBtnText}>Ekle</Text>
              </Pressable>
            ) : null
          }
        />
      </View>
      {photos.length === 0 ? (
        <View style={styles.cardPad}>
          <Text style={styles.muted}>Bu araç için fotoğraf yüklenmemiş.</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.photoScroll}
        >
          {photos.map((p, idx) => (
            <View key={p.id} style={styles.photoTile}>
              <Pressable
                onPress={() => onOpen(idx)}
                accessibilityRole="button"
                accessibilityLabel={p.original_name || `Fotoğraf ${idx + 1}`}
                style={({ pressed }) => [{ width: '100%', height: '100%' }, pressed && { opacity: 0.7 }]}
              >
                <Image source={{ uri: p.url }} style={styles.photoImg} resizeMode="cover" />
              </Pressable>
              {canManage ? (
                <Pressable
                  onPress={() => onDeletePhoto(p.id)}
                  accessibilityLabel="Fotoğrafı sil"
                  hitSlop={8}
                  style={styles.photoDeleteBtn}
                >
                  <Ionicons name="trash" size={14} color="#fff" />
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
      )}
    </Card>
  );
}

function DocumentsCard({
  documents,
  canManage,
  uploading,
  onAddDocuments,
  onOpenDocument,
  onDeleteDocument,
}: {
  documents: VehicleDocument[];
  canManage: boolean;
  uploading: boolean;
  onAddDocuments: () => void | Promise<void>;
  onOpenDocument: (url: string) => void;
  onDeleteDocument: (documentId: number) => void;
}) {
  return (
    <Card padded={false}>
      <View style={styles.cardPad}>
        <SectionTitle
          icon="document-attach-outline"
          title={`Belgeler (${documents.length})`}
          right={
            canManage ? (
              <Pressable
                onPress={onAddDocuments}
                disabled={uploading}
                accessibilityRole="button"
                accessibilityLabel="Belge ekle"
                style={({ pressed }) => [conditionStyles.addBtn, (pressed || uploading) && { opacity: 0.8 }]}
              >
                {uploading ? (
                  <ActivityIndicator color={palette.textStrong} size="small" />
                ) : (
                  <Ionicons name="add" size={16} color={palette.textStrong} />
                )}
                <Text style={conditionStyles.addBtnText}>Ekle</Text>
              </Pressable>
            ) : null
          }
        />
      </View>
      {documents.length === 0 ? (
        <View style={styles.cardPad}>
          <Text style={styles.muted}>Ruhsat, ekspertiz raporu, noter belgesi gibi dosyalar burada tutulur.</Text>
        </View>
      ) : (
        documents.map((d, idx) => (
          <View key={d.id}>
            <DocumentRow d={d} canManage={canManage} onOpen={() => onOpenDocument(d.url)} onDelete={() => onDeleteDocument(d.id)} />
            {idx < documents.length - 1 ? <View style={listDivider} /> : null}
          </View>
        ))
      )}
    </Card>
  );
}

function DocumentRow({
  d,
  canManage,
  onOpen,
  onDelete,
}: {
  d: VehicleDocument;
  canManage: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const isPdf = (d.mime || '').includes('pdf');
  const sizeLabel = d.size_bytes ? `${(d.size_bytes / (1024 * 1024)).toFixed(1)} MB` : '';
  return (
    <Pressable onPress={onOpen} style={({ pressed }) => [conditionStyles.maintRow, pressed && { opacity: 0.7 }]}>
      <View style={conditionStyles.docIconCircle}>
        <Ionicons name={isPdf ? 'document-text-outline' : 'image-outline'} size={20} color={palette.info} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={conditionStyles.maintService} numberOfLines={1}>{d.original_name || 'Belge'}</Text>
        <Text style={styles.muted}>{sizeLabel}</Text>
      </View>
      {canManage ? (
        <Pressable
          onPress={() => {
            Alert.alert('Sil', 'Bu belge silinsin mi?', [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Sil', style: 'destructive', onPress: onDelete },
            ]);
          }}
          accessibilityLabel="Belgeyi sil"
          hitSlop={8}
        >
          <Ionicons name="trash-outline" size={18} color="#fca5a5" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function SectionTitle({
  icon,
  title,
  right,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionHeadLeft}>
        <Ionicons name={icon} size={16} color={palette.brandGlow} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

function Field({
  label,
  value,
  numeric,
}: {
  label: string;
  value: string | null | undefined;
  numeric?: boolean;
}) {
  const show = value != null && value !== '' ? value : '—';
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={[styles.fieldValue, numeric && styles.numeric, !value && styles.fieldValueMuted]}>
        {show}
      </Text>
    </View>
  );
}

function PhoneField({ label, phone }: { label: string; phone: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable onPress={() => void Linking.openURL(`tel:${phone}`)}>
        <Text style={[styles.fieldValue, styles.link]}>{phone}</Text>
      </Pressable>
    </View>
  );
}

function ExpiryBadge({ endsOn, label }: { endsOn?: string | null; label?: string }) {
  const info = useMemo(() => computeExpiry(endsOn), [endsOn]);
  const prefix = label ? `${label}: ` : '';
  if (!info) {
    return <Badge label={`${prefix}bitiş tarihi yok`} bg="rgba(148,163,184,0.18)" fg="#cbd5e1" />;
  }
  const { days } = info;
  if (days < 0) {
    return (
      <Badge
        label={`${prefix}${Math.abs(days)} gün önce bitti`}
        bg="rgba(248,113,113,0.22)"
        fg="#fca5a5"
      />
    );
  }
  if (days <= 30) {
    return (
      <Badge
        label={`${prefix}${days} gün kaldı`}
        bg="rgba(245,158,11,0.22)"
        fg="#fbbf24"
      />
    );
  }
  return (
    <Badge label={`${prefix}${days} gün kaldı`} bg="rgba(34,211,165,0.2)" fg="#34d399" />
  );
}

function computeExpiry(iso?: string | null): { days: number } | null {
  if (!iso) return null;
  const end = new Date(iso);
  if (Number.isNaN(end.getTime())) return null;
  const diffMs = end.getTime() - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return { days };
}

function formatDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  muted: { ...typography.body, color: palette.textMuted },
  heroHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  plate: { ...typography.display, color: palette.textStrong, letterSpacing: 1.2 },
  heroSub: { ...typography.caption, color: palette.textMuted, marginTop: 2 },
  kpiRow: { flexDirection: 'row', gap: spacing.md },
  kpiCell: { flex: 1 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sectionHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sectionTitle: { ...typography.overline, color: palette.textMuted },
  fieldGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
    rowGap: spacing.md,
  },
  field: {
    width: '50%',
    paddingHorizontal: spacing.xs,
    minWidth: 0,
  },
  fieldLabel: {
    ...typography.caption,
    color: palette.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontWeight: '600',
  },
  fieldValue: {
    ...typography.bodyStrong,
    color: palette.textStrong,
    marginTop: 2,
  },
  fieldValueMuted: { color: palette.textMuted, fontWeight: '500' },
  numeric: { fontVariant: ['tabular-nums'] },
  link: { color: palette.info, textDecorationLine: 'underline' },
  notes: {
    ...typography.body,
    color: palette.text,
    marginTop: 4,
    lineHeight: 22,
  },
  totalRight: { ...typography.caption, color: palette.textMuted, fontWeight: '600' },
  expenseRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  expenseTitle: { ...typography.subtitle, color: palette.textStrong },
  expenseSub: { ...typography.caption, color: palette.textMuted, marginTop: 2, fontWeight: '500' },
  expenseAmount: {
    ...typography.bodyStrong,
    color: palette.textStrong,
    fontVariant: ['tabular-nums'],
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.xs,
    marginBottom: -spacing.xs,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(59,130,246,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(96,165,250,0.35)',
  },
  shareBtnActive: {
    backgroundColor: 'rgba(34,211,165,0.18)',
    borderColor: 'rgba(52,211,153,0.45)',
  },
  shareBtnText: { ...typography.caption, color: palette.textStrong, fontWeight: '700', letterSpacing: 0.3 },
  photoScroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.sm },
  photoTile: {
    width: 140,
    height: 100,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: palette.bgSoft,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    marginRight: spacing.sm,
    position: 'relative',
  },
  photoImg: { width: '100%', height: '100%' },
  photoDeleteBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPad: { padding: spacing.lg, paddingBottom: spacing.md },
});

const shareStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 8, 20, 0.7)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: palette.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl + spacing.md,
    borderTopWidth: 1,
    borderColor: palette.surfaceBorder,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.subtitle,
    color: palette.textStrong,
    fontWeight: '700',
  },
  hint: {
    ...typography.caption,
    color: palette.textMuted,
    lineHeight: 18,
  },
  urlBox: {
    backgroundColor: palette.bgSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  url: {
    color: palette.textStrong,
    fontSize: 13,
    fontFamily: 'Courier',
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: palette.brand,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  primaryText: {
    ...typography.body,
    color: '#fff',
    fontWeight: '700',
  },
  secondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: palette.bgSoft,
    borderRadius: radius.md,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
  },
  secondaryText: {
    ...typography.body,
    color: palette.textStrong,
    fontWeight: '600',
  },
  danger: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: 'rgba(248,113,113,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.35)',
  },
  dangerText: {
    ...typography.body,
    color: '#fca5a5',
    fontWeight: '700',
  },
  emptyText: {
    ...typography.body,
    color: palette.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.sm,
  },
});

const conditionStyles = StyleSheet.create({
  docIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: 'rgba(56,189,248,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  stat: {
    flexGrow: 1,
    flexBasis: '47%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: palette.bgSoft,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
  },
  statLabel: {
    ...typography.caption,
    color: palette.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: {
    ...typography.bodyStrong,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  expMeta: {
    ...typography.caption,
    color: palette.textMuted,
    marginTop: spacing.sm,
  },
  panelGrid: {
    gap: 6,
  },
  panelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: palette.bgSoft,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
  },
  panelName: {
    ...typography.body,
    color: palette.textStrong,
    flexShrink: 1,
    marginRight: spacing.sm,
  },
  panelChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  panelChipText: {
    ...typography.caption,
    fontWeight: '700',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(59,130,246,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(96,165,250,0.35)',
  },
  addBtnText: {
    ...typography.caption,
    color: palette.textStrong,
    fontWeight: '700',
  },
  maintRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  maintHead: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  maintDate: {
    ...typography.bodyStrong,
    color: palette.textStrong,
    fontVariant: ['tabular-nums'],
  },
  maintTypeChip: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(96,165,250,0.2)',
  },
  maintTypeText: {
    ...typography.caption,
    color: '#93c5fd',
    fontWeight: '700',
  },
  maintService: {
    ...typography.body,
    color: palette.textStrong,
    marginTop: 2,
  },
  maintCost: {
    ...typography.bodyStrong,
    color: palette.textStrong,
    fontVariant: ['tabular-nums'],
  },
  nextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(245,158,11,0.16)',
  },
  nextPillText: {
    ...typography.caption,
    color: '#fbbf24',
    fontWeight: '600',
  },
  inputLabel: {
    ...typography.caption,
    color: palette.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  input: {
    ...typography.body,
    color: palette.textStrong,
    backgroundColor: palette.bgSoft,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  pickerChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: palette.bgSoft,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
  },
  pickerChipActive: {
    backgroundColor: 'rgba(96,165,250,0.2)',
    borderColor: 'rgba(96,165,250,0.5)',
  },
  pickerChipText: {
    ...typography.caption,
    color: palette.textMuted,
    fontWeight: '600',
  },
  pickerChipTextActive: {
    color: palette.textStrong,
  },
});
