"""
text_prep.py — Cấu hình giọng, bảng phát âm và nạp khoá từ file env cho run_batch.py.

- load_tts_config(): đọc pipeline/config/tts.json, cho phép biến môi trường ghi đè.
- Pronunciations: thay chữ trước khi gửi TTS ("Ecom" → "E-com"), rồi ánh xạ mốc chữ
  trả về ngược lại từ gốc để phụ đề / chữ trên hình vẫn dùng văn bản gốc.
- load_env_file(): nạp biến ELEVENLABS_* từ file dạng KEY=VALUE vào môi trường, không in giá trị.
"""
from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

CONFIG_DIR = Path(__file__).resolve().parent / "config"
DEFAULT_TTS_CONFIG = CONFIG_DIR / "tts.json"


# ---------------------------------------------------------------------------
# Cấu hình giọng
# ---------------------------------------------------------------------------

def load_tts_config(path: Optional[Path] = None, env: Optional[dict] = None) -> dict:
    """Đọc cấu hình giọng; biến môi trường ELEVENLABS_* ghi đè giá trị trong file."""
    env = os.environ if env is None else env
    path = Path(path) if path else DEFAULT_TTS_CONFIG
    with open(path, "r", encoding="utf-8") as f:
        cfg = json.load(f)
    el = cfg.setdefault("elevenlabs", {})
    for key, env_key in (
        ("voice_id", "ELEVENLABS_VOICE_ID"),
        ("model_id", "ELEVENLABS_MODEL_ID"),
        ("output_format", "ELEVENLABS_OUTPUT_FORMAT"),
    ):
        if env.get(env_key):
            el[key] = env[env_key]
    if env.get("ELEVENLABS_SPEED_FACTOR"):
        el["speed_factor"] = float(env["ELEVENLABS_SPEED_FACTOR"])
    if env.get("ELEVENLABS_VOICE_SETTINGS"):
        el["voice_settings"] = json.loads(env["ELEVENLABS_VOICE_SETTINGS"])
    pron = cfg.get("pronunciations_file")
    if pron and not Path(pron).is_absolute():
        cfg["pronunciations_file"] = str(path.parent / pron)
    return cfg


def load_env_file(path: Path, prefix: str = "ELEVENLABS_", env: Optional[dict] = None) -> list[str]:
    """Nạp các biến có tiền tố `prefix` từ file KEY=VALUE vào `env` (mặc định os.environ).

    Không ghi đè biến đã có sẵn. Trả về TÊN các biến đã nạp (không bao giờ trả/in giá trị).
    """
    env = os.environ if env is None else env
    loaded = []
    with open(path, "r", encoding="utf-8") as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            if line.startswith("export "):
                line = line[len("export "):].lstrip()
            if "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            if not key.startswith(prefix) or key in env:
                continue
            val = val.strip()
            if len(val) >= 2 and val[0] == val[-1] and val[0] in "'\"":
                val = val[1:-1]
            env[key] = val
            loaded.append(key)
    return loaded


# ---------------------------------------------------------------------------
# Bảng phát âm
# ---------------------------------------------------------------------------

@dataclass
class PronRule:
    src: str
    dst: str
    pattern: re.Pattern = field(repr=False)


def load_pronunciations(path: Optional[str | Path]) -> list[PronRule]:
    if not path or not Path(path).exists():
        return []
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    rules = []
    for r in data.get("rules", []):
        src, dst = str(r["from"]), str(r["to"])
        if not src or any(ch.isspace() for ch in src):
            raise ValueError(f"Bảng phát âm: 'from' phải là 1 từ không chứa khoảng trắng: {src!r}")
        if not dst.strip():
            raise ValueError(f"Bảng phát âm: 'to' không được rỗng (từ {src!r})")
        pat = re.compile(r"(?<!\w)" + re.escape(src) + r"(?!\w)", re.IGNORECASE)
        rules.append(PronRule(src, dst, pat))
    return rules


@dataclass
class PreparedText:
    original: str
    tts_text: str
    # Mỗi phần tử: (từ gốc, số từ tương ứng trong tts_text)
    word_map: list[tuple[str, int]]

    @property
    def changed(self) -> bool:
        return self.tts_text != " ".join(self.original.split())


def apply_pronunciations(text: str, rules: list[PronRule]) -> PreparedText:
    """Thay chữ theo bảng phát âm, giữ bản đồ từ gốc → số từ đã thay để ánh xạ mốc ngược lại."""
    out_tokens: list[str] = []
    word_map: list[tuple[str, int]] = []
    for tok in text.split():
        new = tok
        for r in rules:
            new = r.pattern.sub(lambda _m, d=r.dst: d, new)
        parts = new.split()
        out_tokens.extend(parts)
        word_map.append((tok, len(parts)))
    return PreparedText(original=text, tts_text=" ".join(out_tokens), word_map=word_map)


def remap_words(tts_words: Optional[list[dict]], prepared: PreparedText) -> Optional[list[dict]]:
    """Ánh xạ mốc chữ của văn bản đã thay về từ gốc.

    Từ gốc bị thay thành nhiều từ → lấy start của từ đầu, end của từ cuối.
    Số từ không khớp (API chuẩn hoá khác) → trả None để bên gọi dùng Whisper dự phòng.
    """
    if not tts_words:
        return None
    expected = sum(n for _, n in prepared.word_map)
    if len(tts_words) != expected:
        return None
    out, i = [], 0
    for orig, n in prepared.word_map:
        chunk = tts_words[i:i + n]
        i += n
        out.append({**chunk[0], "word": orig, "start": chunk[0]["start"], "end": chunk[-1]["end"]})
    return out
