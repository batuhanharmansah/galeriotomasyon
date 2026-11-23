#!/usr/bin/env python3
"""
Geçici (placeholder) marka görsellerini üretir: mor/indigo gradient zemin + beyaz "G" monogramı.

Kullanım (mobile/ klasöründen):
    python3 scripts/generate-brand-assets.py

Gerçek logo geldiğinde bu betiğe gerek kalmaz; docs/BRANDING.md'deki ölçülere göre
assets/*.png dosyalarını doğrudan değiştirin.

Gereksinim: Pillow (pip install pillow). Çıktılar assets/ altına yazılır.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ASSETS = Path(__file__).resolve().parent.parent / "assets"

# Marka renkleri (mobile/src/theme.ts ile aynı)
INDIGO = (99, 102, 241)  # #6366f1
VIOLET = (139, 92, 246)  # #8b5cf6
BG_DEEP = (11, 16, 32)  # #0b1020

FONT_CANDIDATES = [
    ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 0),
    ("/System/Library/Fonts/Helvetica.ttc", 1),
    ("/Library/Fonts/Arial Bold.ttf", 0),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 0),
]


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path, index in FONT_CANDIDATES:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size, index=index)
            except OSError:
                continue
    return ImageFont.load_default()


def gradient(size: int) -> Image.Image:
    """Sol-üst → sağ-alt çapraz indigo→violet gradient."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    denom = max(1, 2 * (size - 1))
    for y in range(size):
        for x in range(size):
            t = (x + y) / denom
            px[x, y] = tuple(round(INDIGO[i] + (VIOLET[i] - INDIGO[i]) * t) for i in range(3))
    return img


def draw_monogram(img: Image.Image, glyph_ratio: float) -> None:
    size = img.size[0]
    font = load_font(int(size * glyph_ratio))
    draw = ImageDraw.Draw(img)
    bbox = draw.textbbox((0, 0), "G", font=font)
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((size - w) / 2 - bbox[0], (size - h) / 2 - bbox[1]), "G", font=font, fill=(255, 255, 255))


def rounded_tile(tile_size: int, canvas: int, radius_ratio: float = 0.22) -> Image.Image:
    """Şeffaf tuval ortasında yuvarlak köşeli gradient karo + monogram."""
    tile = gradient(tile_size)
    draw_monogram(tile, 0.62)
    mask = Image.new("L", (tile_size, tile_size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, tile_size - 1, tile_size - 1), radius=int(tile_size * radius_ratio), fill=255)
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    out.paste(tile.convert("RGBA"), ((canvas - tile_size) // 2, (canvas - tile_size) // 2), mask)
    return out


def main() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)

    # iOS ikon: 1024x1024, ALFA KANALI YOK, köşeleri sistem yuvarlar.
    icon = gradient(1024)
    draw_monogram(icon, 0.62)
    icon.save(ASSETS / "icon.png", optimize=True)

    # Android adaptive foreground: 1024x1024 şeffaf; güvenli alan = orta %66 (≈676px). Zemin: app.json (#0b1020).
    rounded_tile(620, 1024).save(ASSETS / "adaptive-icon.png", optimize=True)

    # Splash: şeffaf 1024x1024, arka plan app.json'daki #0b1020. Logo orta, bol boşluk.
    rounded_tile(560, 1024).save(ASSETS / "splash-icon.png", optimize=True)

    # Web favicon 48x48
    fav = gradient(48)
    draw_monogram(fav, 0.66)
    fav.save(ASSETS / "favicon.png", optimize=True)

    print("Yazıldı:", ", ".join(p.name for p in sorted(ASSETS.glob("*.png"))))


if __name__ == "__main__":
    main()
