"""
tts_engines.py — Các động cơ giọng đọc cho run_batch.py.

- ElevenLabsTTS (mặc định): gọi API `POST /v1/text-to-speech/{voice_id}/with-timestamps`,
  nhận audio + mốc thời gian TỪNG KÝ TỰ → gộp thành mốc từng chữ (không cần chạy Whisper).
  Tài liệu: https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps
- VieNeuTTS (dự phòng, chạy offline trên máy): không có mốc chữ → run_batch dùng Whisper.

Cấu hình ElevenLabs qua biến môi trường (KHÔNG ghi khoá vào repo, log hay file kịch bản):
  ELEVENLABS_API_KEY       bắt buộc — khoá API
  ELEVENLABS_VOICE_ID      mã giọng (run_batch lấy mặc định từ pipeline/config/tts.json)
  ELEVENLABS_MODEL_ID      tuỳ chọn, mặc định eleven_v4
  ELEVENLABS_OUTPUT_FORMAT tuỳ chọn (run_batch: theo tts.json; lớp này mặc định mp3_44100_128)
  ELEVENLABS_BASE_URL      tuỳ chọn, mặc định https://api.elevenlabs.io
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import shutil
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Optional

DEFAULT_EL_MODEL = "eleven_v4"
DEFAULT_EL_FORMAT = "mp3_44100_128"
DEFAULT_EL_BASE_URL = "https://api.elevenlabs.io"


class TTSConfigError(RuntimeError):
    """Thiếu cấu hình (khoá, voice_id...) — thông báo không bao giờ chứa giá trị khoá."""


class TTSRequestError(RuntimeError):
    """API trả lỗi."""


@dataclass
class SynthResult:
    audio_path: Path
    # Mốc từng chữ tính từ đầu file audio (giây), hoặc None nếu engine không cung cấp.
    words: Optional[list[dict]]


# ---------------------------------------------------------------------------
# Tiện ích mốc chữ
# ---------------------------------------------------------------------------

def alignment_to_words(alignment: Optional[dict]) -> Optional[list[dict]]:
    """Gộp mốc từng ký tự của ElevenLabs thành mốc từng chữ (tách theo khoảng trắng).

    Trả None nếu alignment rỗng / sai dạng để bên gọi chuyển sang Whisper.
    """
    if not alignment:
        return None
    chars = alignment.get("characters") or []
    starts = alignment.get("character_start_times_seconds") or []
    ends = alignment.get("character_end_times_seconds") or []
    if not chars or not (len(chars) == len(starts) == len(ends)):
        return None

    words: list[dict] = []
    buf: list[str] = []
    w_start = w_end = 0.0
    for ch, st, en in zip(chars, starts, ends):
        if ch.isspace():
            if buf:
                words.append({"word": "".join(buf), "start": round(w_start, 3), "end": round(w_end, 3)})
                buf = []
            continue
        if not buf:
            w_start = float(st)
        buf.append(ch)
        w_end = float(en)
    if buf:
        words.append({"word": "".join(buf), "start": round(w_start, 3), "end": round(w_end, 3)})
    return words or None


def shift_words(words: list[dict], offset: float, speed: float = 1.0,
                limit: Optional[float] = None) -> list[dict]:
    """Đổi mốc chữ của 1 câu sang mốc tuyệt đối trong tập: chia cho hệ số atempo rồi cộng offset.

    `limit` = độ dài thật của câu sau xử lý (giây): mốc nào vượt quá bị kẹp về offset + limit,
    để từ cuối câu không tràn sang câu sau (ElevenLabs hay để mốc ký tự cuối dài, và khi cắt đuôi lặng).
    """
    out = []
    for w in words:
        st, en = offset + w["start"] / speed, offset + w["end"] / speed
        if limit is not None:
            cap = offset + limit
            st, en = min(st, cap), min(en, cap)
        out.append({**w, "start": round(st, 3), "end": round(en, 3)})
    return out


# ---------------------------------------------------------------------------
# ElevenLabs
# ---------------------------------------------------------------------------

HttpPost = Callable[[str, dict, bytes, float], tuple[int, bytes]]


def _urllib_post(url: str, headers: dict, body: bytes, timeout: float) -> tuple[int, bytes]:
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


class ElevenLabsTTS:
    name = "elevenlabs"
    provides_word_timestamps = True

    def __init__(
        self,
        api_key: Optional[str] = None,
        voice_id: Optional[str] = None,
        model_id: Optional[str] = None,
        language_code: str = "vi",
        output_format: Optional[str] = None,
        voice_settings: Optional[dict] = None,
        base_url: Optional[str] = None,
        http_post: Optional[HttpPost] = None,
        timeout: float = 120.0,
        max_retries: int = 3,
        env: Optional[dict] = None,
    ) -> None:
        env = os.environ if env is None else env
        self._api_key = api_key or env.get("ELEVENLABS_API_KEY") or ""
        self.voice_id = voice_id or env.get("ELEVENLABS_VOICE_ID") or ""
        if not self._api_key:
            raise TTSConfigError(
                "Thiếu ELEVENLABS_API_KEY. Đặt biến môi trường trước khi chạy "
                "(TODO(Sếp): cấp khoá), hoặc chạy giọng dự phòng: --tts-engine vieneu"
            )
        if not self.voice_id:
            raise TTSConfigError(
                "Thiếu voice_id ElevenLabs. Đặt ELEVENLABS_VOICE_ID hoặc truyền --voice-id "
                "(TODO(Sếp): chọn giọng tiếng Việt)."
            )
        self.model_id = model_id or env.get("ELEVENLABS_MODEL_ID") or DEFAULT_EL_MODEL
        self.output_format = output_format or env.get("ELEVENLABS_OUTPUT_FORMAT") or DEFAULT_EL_FORMAT
        self.base_url = (base_url or env.get("ELEVENLABS_BASE_URL") or DEFAULT_EL_BASE_URL).rstrip("/")
        self.language_code = language_code
        self.voice_settings = voice_settings
        self._post = http_post or _urllib_post
        self.timeout = timeout
        self.max_retries = max_retries
        self.chars_sent = 0  # số ký tự `text` đã gửi thành công (để theo dõi hạn mức)

    def __repr__(self) -> str:  # không bao giờ in khoá
        return f"ElevenLabsTTS(voice_id={self.voice_id!r}, model_id={self.model_id!r}, api_key=***)"

    @property
    def audio_ext(self) -> str:
        codec = self.output_format.split("_", 1)[0]
        return {"mp3": ".mp3", "wav": ".wav", "opus": ".opus", "pcm": ".pcm"}.get(codec, ".bin")

    def build_request(self, text: str, previous_text: Optional[str] = None, next_text: Optional[str] = None):
        url = (
            f"{self.base_url}/v1/text-to-speech/{self.voice_id}/with-timestamps"
            f"?output_format={self.output_format}"
        )
        headers = {
            "xi-api-key": self._api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        }
        body: dict = {"text": text, "model_id": self.model_id}
        # language_code không hỗ trợ cho multilingual_v2 (theo tài liệu API).
        if self.language_code and not self.model_id.startswith("eleven_multilingual_v2"):
            body["language_code"] = self.language_code
        if self.voice_settings:
            body["voice_settings"] = self.voice_settings
        if previous_text:
            body["previous_text"] = previous_text
        if next_text:
            body["next_text"] = next_text
        return url, headers, json.dumps(body, ensure_ascii=False).encode("utf-8")

    def synth(
        self,
        text: str,
        out_stem: Path,
        previous_text: Optional[str] = None,
        next_text: Optional[str] = None,
    ) -> SynthResult:
        if self.output_format.startswith("pcm_"):
            raise TTSConfigError("Định dạng pcm_* chưa được hỗ trợ (không có header). Dùng mp3_* hoặc wav_*.")
        url, headers, body = self.build_request(text, previous_text, next_text)

        status, payload = 0, b""
        for attempt in range(self.max_retries + 1):
            status, payload = self._post(url, headers, body, self.timeout)
            if status == 200:
                break
            if status in (429, 500, 502, 503, 504) and attempt < self.max_retries:
                time.sleep(min(2 ** attempt, 8))
                continue
            raise TTSRequestError(f"ElevenLabs trả HTTP {status}: {_error_detail(payload)}")

        try:
            data = json.loads(payload.decode("utf-8"))
            audio = base64.b64decode(data["audio_base64"])
        except (ValueError, KeyError, TypeError) as e:
            raise TTSRequestError(f"Phản hồi ElevenLabs sai dạng: {e}") from e

        self.chars_sent += len(text)
        out_path = Path(str(out_stem) + self.audio_ext)
        out_path.write_bytes(audio)
        words = alignment_to_words(data.get("alignment")) or alignment_to_words(data.get("normalized_alignment"))
        return SynthResult(audio_path=out_path, words=words)


def _error_detail(payload: bytes) -> str:
    """Rút thông báo lỗi ngắn từ thân phản hồi (không chứa header/khoá)."""
    try:
        data = json.loads(payload.decode("utf-8"))
        detail = data.get("detail", data)
        if isinstance(detail, dict):
            detail = detail.get("message") or detail.get("status") or detail
        return str(detail)[:300]
    except Exception:
        return payload[:300].decode("utf-8", errors="replace")


# ---------------------------------------------------------------------------
# VieNeu (dự phòng offline)
# ---------------------------------------------------------------------------

class VieNeuTTS:
    name = "vieneu"
    provides_word_timestamps = False
    audio_ext = ".wav"

    def __init__(self, voice: str = "Hải Đăng", mode: str = "v3turbo") -> None:
        from vieneu import Vieneu  # nạp chậm: chỉ cần khi dùng VieNeu

        self.voice = voice
        self._tts = Vieneu(mode=mode)
        self.sample_rate = int(getattr(self._tts, "sample_rate", 48000))

    def synth(self, text: str, out_stem: Path, previous_text=None, next_text=None) -> SynthResult:
        import soundfile as sf

        audio = self._tts.infer(text, voice=self.voice)
        out_path = Path(str(out_stem) + self.audio_ext)
        # Ghi đúng tần số mẫu của engine (v3turbo 48 kHz, v3nano 24 kHz).
        sf.write(str(out_path), audio, self.sample_rate)
        return SynthResult(audio_path=out_path, words=None)

    def close(self) -> None:
        self._tts = None


# ---------------------------------------------------------------------------
# Bộ đệm giọng từng câu (tiết kiệm ký tự ElevenLabs)
# ---------------------------------------------------------------------------

def tts_cache_key(engine_name: str, text: str, settings: Optional[dict] = None) -> str:
    """Khoá đệm = engine + văn bản gửi TTS + cấu hình giọng (voice/model/format/settings).

    Cố ý KHÔNG tính previous_text/next_text: sửa một câu không làm thu lại các câu bên cạnh.
    Hệ số atempo cũng không nằm trong khoá vì đệm lưu audio gốc (trước atempo).
    """
    blob = json.dumps({"engine": engine_name, "text": text, "settings": settings or {}},
                      ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:20]


class CachedTTS:
    """Bọc một engine TTS: câu đã thu (cùng văn bản + cấu hình) thì lấy lại từ đệm, không gọi API."""

    def __init__(self, inner, cache_dir: Path, settings: Optional[dict] = None) -> None:
        self.inner = inner
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.settings = settings or {}
        self.name = inner.name
        self.cache_hits = 0
        self.cache_misses = 0

    @property
    def chars_sent(self) -> int:
        return getattr(self.inner, "chars_sent", 0)

    @property
    def sample_rate(self):
        return getattr(self.inner, "sample_rate", None)

    def __repr__(self) -> str:
        return f"CachedTTS({self.inner!r}, cache_dir={str(self.cache_dir)!r})"

    def synth(self, text: str, out_stem: Path, previous_text=None, next_text=None) -> SynthResult:
        key = tts_cache_key(self.name, text, self.settings)
        meta_path = self.cache_dir / f"{key}.json"
        if meta_path.exists():
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            cached_audio = self.cache_dir / meta["audio"]
            if cached_audio.exists():
                out_path = Path(str(out_stem) + cached_audio.suffix)
                shutil.copyfile(cached_audio, out_path)
                self.cache_hits += 1
                return SynthResult(audio_path=out_path, words=meta.get("words"))
        res = self.inner.synth(text, out_stem, previous_text=previous_text, next_text=next_text)
        self.cache_misses += 1
        audio_name = f"{key}{Path(res.audio_path).suffix}"
        shutil.copyfile(res.audio_path, self.cache_dir / audio_name)
        meta_path.write_text(json.dumps({"text": text, "engine": self.name, "audio": audio_name,
                                         "words": res.words}, ensure_ascii=False, indent=1), encoding="utf-8")
        return res

    def close(self) -> None:
        if hasattr(self.inner, "close"):
            self.inner.close()
