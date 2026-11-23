# Marka görselleri (mobil)

Şu anda `mobile/assets/` altındaki görseller **geçici yer tutucudur**: indigo→mor gradient zemin üzerinde beyaz "G" monogramı; splash/adaptive zemin rengi `#0b1020`. Gerçek logo geldiğinde aşağıdaki ölçülerle **aynı dosya adlarıyla** değiştirin; `app.json` değişmez.

Yer tutucuları yeniden üretmek için (Pillow gerekir): `cd mobile && python3 scripts/generate-brand-assets.py`

| Dosya | Boyut | Biçim | Notlar |
|-------|-------|-------|--------|
| `assets/icon.png` | 1024×1024 | PNG, **alfa kanalı YOK** | iOS App Store ikonu. Köşeleri sistem yuvarlar; kendiniz yuvarlamayın. Kenarlardan ~%10 boşluk bırakın. |
| `assets/adaptive-icon.png` | 1024×1024 | PNG, şeffaf | Android adaptive **foreground**. Önemli içerik orta **%66** (≈676 px daire) güvenli alanda kalmalı. Zemin rengi `app.json → android.adaptiveIcon.backgroundColor` (`#0b1020`). |
| `assets/splash-icon.png` | 1024×1024 (logo orta ~%50) | PNG, şeffaf | `resizeMode: contain`; arka plan `app.json → splash.backgroundColor` = `#0b1020`. |
| `assets/favicon.png` | 48×48 | PNG | Yalnızca `expo start --web`. |

Mağaza varlıkları (repoda tutulmaz, ayrıca hazırlanır):

- **Google Play**: 512×512 uygulama ikonu (PNG, 32-bit), 1024×500 öne çıkan görsel, en az 2 telefon ekran görüntüsü.
- **App Store**: 1024×1024 ikon (yukarıdaki `icon.png`), 6.7" (1290×2796) ve 6.5" (1284×2778) ekran görüntüleri, gerekirse iPad 12.9".

## Marka renkleri

| Token | Değer | Kullanım |
|-------|-------|----------|
| `bgDeep` | `#0b1020` | Splash/adaptive zemin, uygulama arka planı |
| `brand` | `#6366f1` | Gradient başlangıcı (indigo) |
| `brandStrong` | `#8b5cf6` | Gradient sonu (mor) |
| `brandGlow` | `#a78bfa` | Vurgu |

Kaynak: `mobile/src/theme.ts` ve `backend/resources/css/panel.css` (`:root`).

## Değiştirdikten sonra

1. `cd mobile && npx expo-doctor` (görsel ölçü uyarıları).
2. Yeni bir **development/preview** build alın; ikon ve splash yalnızca native build'de güncellenir (OTA ile değişmez).
