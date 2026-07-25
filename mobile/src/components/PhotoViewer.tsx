import { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { palette, radius, spacing, typography } from '../theme';

export type PhotoViewerItem = {
  url: string;
  name?: string | null;
};

type Props = {
  visible: boolean;
  photos: PhotoViewerItem[];
  initialIndex?: number;
  onClose: () => void;
};

export function PhotoViewer({ visible, photos, initialIndex = 0, onClose }: Props) {
  const scrollRef = useRef<ScrollView | null>(null);
  const [size, setSize] = useState(() => Dimensions.get('window'));
  const { width, height } = size;
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    if (!visible) return;
    setIndex(initialIndex);
    const id = setTimeout(() => {
      scrollRef.current?.scrollTo({ x: initialIndex * width, y: 0, animated: false });
    }, 30);
    return () => clearTimeout(id);
  }, [visible, initialIndex, width]);

  useEffect(() => {
    const sub = Dimensions.addEventListener('change', ({ window: w }) => {
      setSize(w);
    });
    return () => sub?.remove();
  }, []);

  const count = photos.length;
  if (!visible || count === 0) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} />
    );
  }

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nextIndex = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    if (nextIndex !== index) setIndex(nextIndex);
  };

  const goTo = (target: number) => {
    const clamped = Math.max(0, Math.min(count - 1, target));
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, y: 0, animated: true });
  };

  const current = photos[index];
  const multi = count > 1;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <StatusBar
        barStyle="light-content"
        backgroundColor="rgba(0,0,0,0.9)"
        animated
      />
      <View style={styles.root}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onMomentumEnd}
          bounces={false}
        >
          {photos.map((p) => (
            <View key={p.url} style={[styles.page, { width, height }]}>
              <Image
                source={{ uri: p.url }}
                style={[styles.img, { width, height }]}
                resizeMode="contain"
              />
            </View>
          ))}
        </ScrollView>

        <View pointerEvents="box-none" style={styles.overlay}>
          <View style={styles.topBar} pointerEvents="box-none">
            <View style={styles.counterPill}>
              <Text style={styles.counterText}>
                {index + 1} / {count}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              hitSlop={12}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
          </View>

          {multi ? (
            <>
              <Pressable
                onPress={() => goTo(index - 1)}
                disabled={index === 0}
                accessibilityRole="button"
                accessibilityLabel="Önceki fotoğraf"
                style={({ pressed }) => [
                  styles.navBtn,
                  styles.navLeft,
                  index === 0 && styles.navDisabled,
                  pressed && styles.iconBtnPressed,
                ]}
                hitSlop={12}
              >
                <Ionicons name="chevron-back" size={28} color="#fff" />
              </Pressable>
              <Pressable
                onPress={() => goTo(index + 1)}
                disabled={index === count - 1}
                accessibilityRole="button"
                accessibilityLabel="Sonraki fotoğraf"
                style={({ pressed }) => [
                  styles.navBtn,
                  styles.navRight,
                  index === count - 1 && styles.navDisabled,
                  pressed && styles.iconBtnPressed,
                ]}
                hitSlop={12}
              >
                <Ionicons name="chevron-forward" size={28} color="#fff" />
              </Pressable>
            </>
          ) : null}

          {current?.name ? (
            <View style={styles.captionWrap} pointerEvents="none">
              <Text style={styles.captionText} numberOfLines={2}>
                {current.name}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(4, 8, 20, 0.96)',
  },
  page: { alignItems: 'center', justifyContent: 'center' },
  img: { backgroundColor: '#000' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  topBar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : 24,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    borderRadius: radius.pill,
  },
  counterText: {
    ...typography.caption,
    color: '#fff',
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: { opacity: 0.7 },
  navBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -26,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navLeft: { left: spacing.md },
  navRight: { right: spacing.md },
  navDisabled: { opacity: 0.25 },
  captionWrap: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 48 : 32,
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  captionText: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
