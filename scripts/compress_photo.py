#!/usr/bin/env python3
"""Сжимает фото товара в webp (запасной путь — jpeg), сторона 400–600 px."""
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.stderr.write("Нужен Pillow: pip install pillow\n")
    sys.exit(2)

def main():
    if len(sys.argv) < 3:
        sys.stderr.write("usage: compress_photo.py IN OUT [max_side=560] [quality=72]\n")
        return 2
    src, dest = Path(sys.argv[1]), Path(sys.argv[2])
    max_side = int(sys.argv[3]) if len(sys.argv) > 3 else 560
    quality = int(sys.argv[4]) if len(sys.argv) > 4 else 72
    max_side = max(400, min(600, max_side))
    im = Image.open(src)
    if im.mode in ("P", "LA"):
        im = im.convert("RGBA")
    if im.mode == "RGBA":
        bg = Image.new("RGB", im.size, (14, 17, 22))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    elif im.mode != "RGB":
        im = im.convert("RGB")
    w, h = im.size
    if max(w, h) > max_side:
        scale = max_side / max(w, h)
        im = im.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    suf = dest.suffix.lower()
    tmp = dest
    try:
        if suf != ".jpg" and suf != ".jpeg":
            if suf != ".webp":
                dest = dest.with_suffix(".webp")
            im.save(dest, "WEBP", quality=quality, method=6)
        else:
            im.save(dest, "JPEG", quality=quality, optimize=True)
    except Exception:
        dest = Path(sys.argv[2]).with_suffix(".jpg")
        im.save(dest, "JPEG", quality=quality, optimize=True)
    print(dest)
    return 0

if __name__ == "__main__":
    sys.exit(main())
