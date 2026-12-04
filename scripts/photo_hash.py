#!/usr/bin/env python3
"""dHash (64 бита) для фото ленты. Пути — по одному в строке на stdin, ответ — JSON {путь: hex}."""
import json
import sys

try:
    from PIL import Image
except ImportError:
    sys.stderr.write("Нужен Pillow: pip install pillow\n")
    sys.exit(2)


def dhash(path, size=8):
    with Image.open(path) as im:
        im = im.convert("L").resize((size + 1, size), Image.LANCZOS)
        px = list(im.get_flattened_data()) if hasattr(im, 'get_flattened_data') else list(im.getdata())
    bits = 0
    for row in range(size):
        for col in range(size):
            left = px[row * (size + 1) + col]
            right = px[row * (size + 1) + col + 1]
            bits = (bits << 1) | (1 if left > right else 0)
    return "%016x" % bits


def main():
    out = {}
    for line in sys.stdin:
        p = line.strip()
        if not p:
            continue
        try:
            out[p] = dhash(p)
        except Exception as e:  # битое фото — без хэша
            sys.stderr.write("skip %s: %s\n" % (p, e))
    sys.stdout.write(json.dumps(out))


if __name__ == "__main__":
    main()
