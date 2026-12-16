"""
check_font_glyphs.py — Kiểm thật độ phủ ký tự tiếng Việt của file phông (fontTools, đọc bảng cmap).

Bộ ký tự kiểm: 12 nguyên âm (a ă â e ê i o ô ơ u ư y) × 6 dạng (không dấu + sắc, huyền, hỏi, ngã, nặng)
+ đ, cả chữ thường lẫn chữ HOA = 146 ký tự dựng sẵn (NFC). Thiếu ký tự nào là in ra.

Cách dùng:
  .venv/bin/python pipeline/check_font_glyphs.py template/public/fonts/*.ttf
Thoát mã 1 nếu có phông thiếu ký tự.
"""
import sys
import unicodedata

from fontTools.ttLib import TTFont

VOWELS = "aăâeêioôơuưy"
TONES = ["", "́", "̀", "̉", "̃", "̣"]  # không dấu, sắc, huyền, hỏi, ngã, nặng


def vietnamese_chars() -> list[str]:
    chars = []
    for v in VOWELS:
        for t in TONES:
            c = unicodedata.normalize("NFC", v + t)
            assert len(c) == 1, f"không dựng sẵn được: {v!r}+{t!r}"
            chars.append(c)
    chars.append("đ")
    return chars + [c.upper() for c in chars]


def check(path: str) -> list[str]:
    font = TTFont(path, lazy=True)
    cmap = font.getBestCmap() or {}
    return [c for c in vietnamese_chars() if ord(c) not in cmap]


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    total = len(vietnamese_chars())
    bad = 0
    for path in sys.argv[1:]:
        missing = check(path)
        status = "ĐỦ" if not missing else f"THIẾU {len(missing)}: {''.join(missing)}"
        print(f"{path}: {total - len(missing)}/{total} ký tự tiếng Việt — {status}")
        bad += bool(missing)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
