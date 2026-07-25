import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type DimensionValue,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { palette, radius, spacing, typography } from '../theme';

/**
 * VehicleDetailScreen'deki ShareModal/MaintenanceFormModal'ın ortak iskeleti.
 * Backdrop + slide-up sheet + başlık + kaydırılabilir gövde + aksiyon satırı.
 */
export function FormSheet({
  visible,
  title,
  onClose,
  children,
  onSave,
  saving,
  saveLabel = 'Kaydet',
  onDelete,
  deleting,
  deleteLabel = 'Sil',
  maxHeight = '92%',
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  onSave?: () => void;
  saving?: boolean;
  saveLabel?: string;
  onDelete?: () => void;
  deleting?: boolean;
  deleteLabel?: string;
  maxHeight?: DimensionValue;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { maxHeight }]} onPress={() => { /* no-op */ }}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Kapat">
              <Ionicons name="close" size={22} color={palette.textStrong} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.md }}>
            {children}
          </ScrollView>
          {onSave || onDelete ? (
            <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
              {onSave ? (
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={onSave}
                    disabled={saving}
                    style={({ pressed }) => [styles.primary, (pressed || saving) && { opacity: 0.8 }]}
                  >
                    {saving ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Ionicons name="save-outline" size={18} color="#fff" />
                    )}
                    <Text style={styles.primaryText}>{saveLabel}</Text>
                  </Pressable>
                  <Pressable onPress={onClose} style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.8 }]}>
                    <Text style={styles.secondaryText}>Vazgeç</Text>
                  </Pressable>
                </View>
              ) : null}
              {onDelete ? (
                <Pressable
                  onPress={onDelete}
                  disabled={deleting}
                  style={({ pressed }) => [styles.danger, (pressed || deleting) && { opacity: 0.7 }]}
                >
                  {deleting ? (
                    <ActivityIndicator color="#fca5a5" size="small" />
                  ) : (
                    <Text style={styles.dangerText}>{deleteLabel}</Text>
                  )}
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function LabeledInput({
  label,
  multiline,
  ...rest
}: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={palette.textMuted}
        style={[styles.input, multiline && { minHeight: 80, textAlignVertical: 'top' }]}
        multiline={multiline}
        {...rest}
      />
    </View>
  );
}

/** Enum sözlüğü (`Record<string,string>`) için chip seçici. */
export function EnumPicker({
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
    <ChipSelect
      label={label}
      value={value}
      options={Object.entries(options).map(([v, lbl]) => ({ value: v, label: lbl }))}
      onChange={(v) => onChange(v as string)}
    />
  );
}

/** Header'ın `right` slotunda kullanılan pill aksiyon butonu ("Ekle", "Yeni satış" vb.). */
export function HeaderActionButton({
  label,
  icon = 'add',
  onPress,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.8 }]}
    >
      <Ionicons name={icon} size={16} color={palette.textStrong} />
      <Text style={styles.headerBtnText}>{label}</Text>
    </Pressable>
  );
}

export type ChipOption = { value: string | number; label: string };

/** Kısa varlık listeleri için chip seçici (kasa hesabı, kategori, ödeme yöntemi vb.). */
export function ChipSelect({
  label,
  value,
  options,
  onChange,
  allowClear,
}: {
  label: string;
  value: string | number | null;
  options: ChipOption[];
  onChange: (v: string | number | null) => void;
  allowClear?: boolean;
}) {
  return (
    <View>
      <Text style={styles.inputLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {allowClear ? (
          <Pressable
            onPress={() => onChange(null)}
            style={({ pressed }) => [
              styles.pickerChip,
              value == null && styles.pickerChipActive,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={[styles.pickerChipText, value == null && styles.pickerChipTextActive]}>Yok</Text>
          </Pressable>
        ) : null}
        {options.map((opt) => {
          const selected = value === opt.value;
          return (
            <Pressable
              key={String(opt.value)}
              onPress={() => onChange(opt.value)}
              style={({ pressed }) => [
                styles.pickerChip,
                selected && styles.pickerChipActive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={[styles.pickerChipText, selected && styles.pickerChipTextActive]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export const styles = StyleSheet.create({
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
  headerBtn: {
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
  headerBtnText: {
    ...typography.caption,
    color: palette.textStrong,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
