#!/usr/bin/env python3
"""Genera les icones PNG del manifest (192/512, any i maskable) a partir del
disseny de `public/favicon.svg`, sense cap dependència de runtime.

Requereix Pillow (eina de desenvolupament, no del bundle): `pip install pillow`.
Ús: `python3 scripts/generate-icons.py`
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

BLUE = (29, 78, 216, 255)
WHITE = (255, 255, 255, 255)
AMBER = (251, 191, 36, 255)


def draw_icon(size: int, maskable: bool) -> Image.Image:
    ss = 4
    s = size * ss
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Escala: 64 unitats del viewBox SVG -> píxels. Maskable: fons ple + 72 %.
    scale = (s / 64) * (0.72 if maskable else 1.0)
    off = (s - 64 * scale) / 2

    def pt(x: float, y: float) -> tuple[float, float]:
        return (off + x * scale, off + y * scale)

    if maskable:
        d.rectangle([0, 0, s, s], fill=BLUE)
    else:
        d.rounded_rectangle([0, 0, s - 1, s - 1], radius=14 * scale, fill=BLUE)

    # Creu blanca (barra vertical 27..37 x 14..50 + barra horitzontal 17..47 x 24..34)
    d.rectangle([pt(27, 14), pt(37, 50)], fill=WHITE)
    d.rectangle([pt(17, 24), pt(47, 34)], fill=WHITE)

    # Línia de pols (polilínia 10,46 -> 22,46 -> 26,38 -> 31,50 -> 35,43 -> 54,43)
    points = [pt(x, y) for x, y in [(10, 46), (22, 46), (26, 38), (31, 50), (35, 43), (54, 43)]]
    width = max(1, int(round(3.5 * scale)))
    d.line(points, fill=AMBER, width=width, joint="curve")
    r = width / 2
    for px, py in points:
        d.ellipse([px - r, py - r, px + r, py + r], fill=AMBER)

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    for size in (192, 512):
        draw_icon(size, maskable=False).save(PUBLIC / f"icon-{size}.png", optimize=True)
        draw_icon(size, maskable=True).save(PUBLIC / f"icon-maskable-{size}.png", optimize=True)
        print(f"icon-{size}.png + icon-maskable-{size}.png")


if __name__ == "__main__":
    main()
