"""
run_batch.py — Cỗ máy sản xuất hàng loạt video ngắn chia sẻ kiến thức (100% local).

Quy trình tối ưu 2 pha:
  - Pha 1: Thu toàn bộ giọng đọc của cả lô — mặc định ElevenLabs (API, có mốc từng chữ),
           dự phòng VieNeu-TTS offline (--tts-engine vieneu, mốc chữ lấy bằng Whisper)
           (KHÔNG dùng silenceremove, tốc độ mặc định 0.97x ấm áp, làm mượt 15ms/25ms).
           Xuất <id>_words.json (mốc từng chữ tuyệt đối trong tập) cho phụ đề/SFX.
  - Pha 2: Dựng hình bằng 1 Khuôn đúc Remotion dùng chung → Đóng gói FFmpeg 1 nhịp (-c:v copy,
           đủ 3 thẻ màu bt709 + cân âm lượng -14.5 LUFS) → Tự chụp 1 Ảnh lưới 9 khung QC.

Cách dùng:
  # ElevenLabs (giọng/model/tốc độ theo pipeline/config/tts.json; khoá ELEVENLABS_API_KEY
  # lấy từ môi trường hoặc --env-file, không bao giờ in ra)
  python pipeline/run_batch.py --input examples/sample_episode.json --env-file /đường/dẫn/secrets.env
  # VieNeu offline (không cần khoá)
  python pipeline/run_batch.py --input workspace/01_drafts/ --tts-engine vieneu --voice "Hải Đăng" --speed 0.97
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from text_prep import (  # noqa: E402
    DEFAULT_TTS_CONFIG, apply_pronunciations, load_env_file, load_pronunciations, load_tts_config, remap_words,
)
from tts_engines import CachedTTS, ElevenLabsTTS, TTSConfigError, VieNeuTTS, shift_words  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parent.parent
TEMPLATE_DIR = REPO_ROOT / "template"
PUBLIC_DIR = TEMPLATE_DIR / "public"
DEFAULT_OUT_ROOT = REPO_ROOT / "workspace" / "01_drafts"


def find_bin(env_key: str, candidates: list[str]) -> str:
    env_val = os.environ.get(env_key)
    if env_val and Path(env_val).exists():
        return env_val
    for name in candidates:
        found = shutil.which(name)
        if found:
            return found
    raise FileNotFoundError(
        f"Không tìm thấy công cụ {candidates[0]}. Hãy cài đặt và thêm vào PATH, hoặc đặt biến môi trường {env_key}."
    )


def run_cmd(cmd: list[str], cwd: Path | None = None) -> subprocess.CompletedProcess:
    p = subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if p.returncode != 0:
        raise RuntimeError(
            f"Lệnh lỗi ({p.returncode}): {' '.join(cmd)}\nSTDOUT:\n{p.stdout}\nSTDERR:\n{p.stderr}"
        )
    return p


def get_duration(ffprobe: str, path: Path) -> float:
    p = run_cmd([
        ffprobe, "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path),
    ])
    return float(p.stdout.strip())


def parse_tail_silence(silencedetect_log: str, duration: float) -> float | None:
    """Từ log `silencedetect`, trả mốc bắt đầu đoạn lặng kéo tới hết file (đuôi câu), hoặc None nếu đuôi có tiếng."""
    starts = [float(x) for x in re.findall(r"silence_start:\s*(-?\d+(?:\.\d+)?)", silencedetect_log)]
    ends = [float(x) for x in re.findall(r"silence_end:\s*(-?\d+(?:\.\d+)?)", silencedetect_log)]
    if not starts:
        return None
    last_start = starts[-1]
    # Đoạn lặng cuối chưa đóng (không có silence_end sau nó) hoặc đóng sát cuối file → là đuôi lặng.
    if len(ends) < len(starts) or ends[-1] >= duration - 0.02:
        return max(0.0, last_start)
    return None


def tail_trim_point(ffmpeg: str, path: Path, duration: float, margin: float, noise_db: float = -45.0) -> float:
    """Điểm cắt đuôi = lúc hết tiếng + margin (không dùng silenceremove; chỉ cắt cứng phần lặng cuối file)."""
    log = run_cmd([ffmpeg, "-hide_banner", "-i", str(path), "-af",
                   f"silencedetect=n={noise_db}dB:d=0.08", "-f", "null", "-"]).stderr
    tail = parse_tail_silence(log, duration)
    if tail is None:
        return duration
    return min(duration, tail + margin)


def qc_timestamps(duration: float, scene_spans: list[tuple[float, float]] | None) -> list[float]:
    """9 mốc cho ảnh lưới 3x3: mỗi cảnh (trừ cảnh kết) ít nhất 1 khung ở giữa cảnh, phần còn lại rải đều,
    rồi 2 khung cuối là mốc ĐẦU (+0.4 s) và mốc CUỐI (-0.15 s) của cảnh kết."""
    end_t = max(0.2, duration - 0.15)
    if not scene_spans or len(scene_spans) < 2 or scene_spans[-1][0] <= 1.0:
        return [round(min(end_t, 0.3 + i * (end_t - 0.3) / 8), 3) for i in range(9)]
    ls = scene_spans[-1][0]
    must = [(a + b) / 2 for a, b in scene_spans[:-1]][:7]
    body = list(must)
    k = 1
    while len(body) < 7:  # rải thêm khung đều trên [0.5, ls), bỏ khung quá sát khung đã có
        cands = [0.5 + i * (ls - 0.5) / (7 + k) for i in range(8 + k)]
        for c in cands:
            if len(body) < 7 and all(abs(c - b) > 0.8 for b in body):
                body.append(c)
        k += 1
        if k > 20:
            break
    body = sorted(body)[:7]
    return [round(t, 3) for t in body + [min(end_t, ls + 0.4), end_t]]


_VI_DIGIT = {"0": "không", "1": "một", "2": "hai", "3": "ba", "4": "bốn", "5": "năm",
             "6": "sáu", "7": "bảy", "8": "tám", "9": "chín"}


def _norm_token(tok: str) -> str:
    t = re.sub(r"[^\w]", "", tok.lower())
    # Con số trên phụ đề ("35%", "4,3", "600.000") ghép với chữ đọc đầu tiên của nó ("ba", "bốn", "sáu").
    return _VI_DIGIT.get(t[0], t) if t[:1].isdigit() else t


def caption_token_times(cap_text: str, words: list[dict]) -> list[float] | None:
    """Mốc sáng cho từng chữ của phụ đề rút gọn: chữ nào có trong lời đọc (theo thứ tự) lấy mốc của chữ đó,
    chữ không ghép được (ký hiệu, chữ viết khác) nội suy đều giữa 2 mốc ghép được kề bên."""
    toks = cap_text.split()
    if not toks or not words:
        return None
    spoken = [(_norm_token(w["word"]), float(w["start"])) for w in words]
    times: list[float | None] = []
    j = 0
    for tok in toks:
        key = _norm_token(tok)
        hit = next((k for k in range(j, len(spoken)) if key and spoken[k][0] == key), None)
        if hit is None:
            times.append(None)
        else:
            times.append(spoken[hit][1])
            j = hit + 1
    first, last = spoken[0][1], spoken[-1][1]
    out: list[float] = []
    i = 0
    while i < len(times):
        if times[i] is not None:
            out.append(times[i]); i += 1; continue
        k = i
        while k < len(times) and times[k] is None:
            k += 1
        lo = out[-1] if out else first
        hi = times[k] if k < len(times) else last
        n = k - i + 1
        out.extend(lo + (hi - lo) * (m + 1) / n for m in range(k - i))
        i = k
    for m in range(1, len(out)):  # không lùi thời gian
        out[m] = max(out[m], out[m - 1])
    return [round(t, 3) for t in out]


# Trần đỉnh giao hàng là -2.0 dBTP; đặt đích -2.3 vì mã hoá AAC sau loudnorm thường đẩy đỉnh lên ~0.1–0.2 dB.
LOUD_I, LOUD_TP, LOUD_LRA = -14.5, -2.3, 7


def loudnorm_two_pass(ffmpeg: str, src: Path) -> str:
    """Lượt 1 đo (print_format=json), trả bộ lọc lượt 2 có measured_* để bám sát -14.5 LUFS / -2.0 dBTP.

    Đo hỏng thì lùi về loudnorm 1 lượt như cũ.
    """
    base = f"loudnorm=I={LOUD_I}:TP={LOUD_TP}:LRA={LOUD_LRA}"
    try:
        log = run_cmd([ffmpeg, "-hide_banner", "-i", str(src), "-vn", "-af", base + ":print_format=json",
                       "-f", "null", "-"]).stderr
        m = json.loads(log[log.rindex("{"): log.rindex("}") + 1])
        return (f"{base}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
                f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}")
    except (RuntimeError, ValueError, KeyError) as e:
        print(f"  [MASTER] Không đo được loudnorm lượt 1 ({e}); dùng 1 lượt")
        return base


def collect_inputs(input_path: Path) -> list[Path]:
    if input_path.is_file():
        return [input_path]
    if input_path.is_dir():
        files = sorted(
            p for p in input_path.glob("*.json")
            if not p.name.endswith("_rendered_props.json")
        )
        return files
    raise FileNotFoundError(f"Không tìm thấy đường dẫn đầu vào: {input_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="AI Short Video Factory — Batch Producer")
    parser.add_argument("--input", required=True, help="File .json hoặc thư mục chứa các file kịch bản .json")
    parser.add_argument("--output-root", default=str(DEFAULT_OUT_ROOT), help="Thư mục gốc lưu bản nháp")
    parser.add_argument("--config", default=str(DEFAULT_TTS_CONFIG), help="File cấu hình giọng (mặc định pipeline/config/tts.json)")
    parser.add_argument("--env-file", default=None,
                        help="File KEY=VALUE chứa ELEVENLABS_API_KEY; chỉ nạp biến ELEVENLABS_*, không in giá trị")
    parser.add_argument("--tts-engine", choices=["elevenlabs", "vieneu"], default=None,
                        help="Động cơ giọng đọc: elevenlabs (mặc định theo tts.json, cần khoá API) | vieneu (offline, dự phòng)")
    parser.add_argument("--voice-id", default=None, help="voice_id ElevenLabs (ghi đè tts.json / ELEVENLABS_VOICE_ID)")
    parser.add_argument("--voice", default=None, help="Tên giọng preset của VieNeu-TTS (chỉ dùng với --tts-engine vieneu)")
    parser.add_argument("--words", choices=["auto", "whisper", "none"], default="auto",
                        help="Mốc từng chữ: auto = dùng mốc ElevenLabs, thiếu thì chạy Whisper; whisper = luôn Whisper; none = bỏ qua")
    parser.add_argument("--whisper-model", default="small", help="Model Whisper khi cần dự phòng")
    parser.add_argument("--speed", type=float, default=None,
                        help="Hệ số tốc độ hậu kỳ FFmpeg atempo (giữ cao độ). Mặc định speed_factor trong tts.json "
                             "(ElevenLabs 1.10 vì eleven_v4 bỏ qua voice_settings.speed; VieNeu 0.97)")
    parser.add_argument("--tts-mode", default=None, help="Chế độ VieNeu-TTS: v3turbo (48 kHz) hoặc v3nano (24 kHz, cho máy yếu)")
    parser.add_argument("--tts-cache", default=None,
                        help="Thư mục đệm giọng từng câu (mặc định <output-root>/_tts_cache). Câu không đổi thì không gọi lại API")
    parser.add_argument("--no-tts-cache", action="store_true", help="Tắt đệm giọng, luôn thu lại mọi câu")
    parser.add_argument("--trim-tail", type=float, default=None, metavar="GIÂY",
                        help="Cắt phần lặng ở đuôi mỗi câu TTS, chừa lại GIÂY (tính sau atempo, vd 0.1). "
                             "Không dùng silenceremove: chỉ cắt cứng sau điểm hết tiếng + fade 25 ms")
    parser.add_argument("--tts-only", action="store_true",
                        help="Chỉ thu giọng + mốc chữ (Khâu 3, để Asset QA nghe trước), chép voice ra thư mục tập, không dựng hình")
    parser.add_argument("--concurrency", type=int, default=4, help="Số luồng dựng hình Remotion")
    args = parser.parse_args()

    ffmpeg = find_bin("FFMPEG_PATH", ["ffmpeg", "ffmpeg.exe"])
    ffprobe = find_bin("FFPROBE_PATH", ["ffprobe", "ffprobe.exe"])
    npx_cmd = find_bin("NPX_PATH", ["npx.cmd", "npx"] if os.name == "nt" else ["npx"])

    input_files = collect_inputs(Path(args.input).resolve())
    if not input_files:
        print("Không tìm thấy file kịch bản .json nào.")
        sys.exit(1)

    out_root = Path(args.output_root).resolve()
    has_bgm = (PUBLIC_DIR / "bgm.mp3").exists()
    t_all = time.time()

    # ============================================================
    # PHA 1: THU TOÀN BỘ GIỌNG ĐỌC CẢ LÔ TRƯỚC (KHI CPU CÒN MÁT)
    # ============================================================
    if args.env_file:
        loaded = load_env_file(Path(args.env_file))
        print(f"Đã nạp từ --env-file: {', '.join(loaded) or '(không có biến ELEVENLABS_* mới)'}")
    cfg = load_tts_config(Path(args.config))
    engine = args.tts_engine or cfg.get("engine", "elevenlabs")
    eng_cfg = cfg.get(engine, {})
    speed = args.speed if args.speed is not None else float(eng_cfg.get("speed_factor", 1.0))
    pron_rules = load_pronunciations(cfg.get("pronunciations_file"))
    print(f"Bảng phát âm: {len(pron_rules)} mục | Tốc độ hậu kỳ atempo={speed:.2f}")

    t0 = time.time()
    try:
        if engine == "elevenlabs":
            tts = ElevenLabsTTS(
                voice_id=args.voice_id or eng_cfg.get("voice_id"),
                model_id=eng_cfg.get("model_id"),
                output_format=eng_cfg.get("output_format"),
                voice_settings=eng_cfg.get("voice_settings"),
                language_code=eng_cfg.get("language_code", "vi"),
            )
            print(f"=== [PHA 1/2] ElevenLabs {tts!r} cho {len(input_files)} tập ===")
        else:
            voice = args.voice or eng_cfg.get("voice", "Hải Đăng")
            mode = args.tts_mode or eng_cfg.get("mode", "v3turbo")
            print(f"=== [PHA 1/2] Nạp VieNeu-TTS ({voice}, {mode}) cho {len(input_files)} tập ===")
            tts = VieNeuTTS(voice=voice, mode=mode)
            print(f"Đã nạp giọng đọc ({tts.sample_rate} Hz) trong {time.time() - t0:.1f}s")
    except TTSConfigError as e:
        print(f"LỖI CẤU HÌNH GIỌNG: {e}")
        sys.exit(2)

    if not args.no_tts_cache:
        cache_dir = Path(args.tts_cache).resolve() if args.tts_cache else out_root / "_tts_cache"
        if engine == "elevenlabs":
            cache_settings = {"voice_id": tts.voice_id, "model_id": tts.model_id, "output_format": tts.output_format,
                              "voice_settings": tts.voice_settings, "language_code": tts.language_code}
        else:
            cache_settings = {"voice": voice, "mode": mode}
        tts = CachedTTS(tts, cache_dir, cache_settings)
        print(f"Đệm giọng từng câu: {cache_dir}")

    prepared_jobs = []

    for json_path in input_files:
        with open(json_path, "r", encoding="utf-8") as f:
            ep = json.load(f)

        ep_id = ep.get("id") or json_path.stem
        ep_dir = out_root / ep_id
        ep_dir.mkdir(parents=True, exist_ok=True)
        tmp_dir = ep_dir / "_tmp_audio"
        if tmp_dir.exists():
            shutil.rmtree(tmp_dir)
        tmp_dir.mkdir(parents=True, exist_ok=True)

        t_tts = time.time()
        concat_files = []
        cursor = 0.0
        out_scenes = []
        idx = 0

        # 0.25s khoảng lặng đầu để nền tảng mạng xã hội không nuốt chữ đầu tiên
        lead_wav = tmp_dir / "lead.wav"
        run_cmd([ffmpeg, "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "0.250", str(lead_wav)])
        concat_files.append(lead_wav)
        cursor += 0.250

        ep_words: list[dict] = []
        words_complete = True
        # Văn bản gửi TTS đã qua bảng phát âm; phụ đề (cap) và chữ trên hình giữ nguyên văn bản gốc.
        prepared_lines = [apply_pronunciations(ln["tts"], pron_rules)
                          for sc in ep["scenes"] for ln in sc.get("lines", [])]
        all_lines = [p.tts_text for p in prepared_lines]

        for sc in ep["scenes"]:
            sc_start = round(cursor, 3)
            sc_caps = []
            lines = sc.get("lines", [])
            for li_idx, line in enumerate(lines):
                idx += 1
                clean_wav = tmp_dir / f"line_{idx:02d}_clean.wav"
                prepared = prepared_lines[idx - 1]
                res = tts.synth(
                    prepared.tts_text,
                    tmp_dir / f"line_{idx:02d}_raw",
                    previous_text=all_lines[idx - 2] if idx >= 2 else None,
                    next_text=all_lines[idx] if idx < len(all_lines) else None,
                )
                raw_wav = res.audio_path

                raw_dur = get_duration(ffprobe, raw_wav)
                keep_raw = raw_dur
                if args.trim_tail is not None:
                    keep_raw = tail_trim_point(ffmpeg, raw_wav, raw_dur, args.trim_tail * speed)
                target_dur = keep_raw / speed
                fade_out_start = max(0.05, target_dur - 0.025)
                # KHÔNG dùng silenceremove để giữ trọn âm cuối ấm áp
                trim = f"atrim=0:{keep_raw:.3f}," if keep_raw < raw_dur else ""
                af = f"{trim}atempo={speed:.2f},afade=t=in:st=0:d=0.015,afade=t=out:st={fade_out_start:.3f}:d=0.025"
                run_cmd([ffmpeg, "-y", "-i", str(raw_wav), "-af", af, "-ar", "48000", "-ac", "1", str(clean_wav)])
                dur = get_duration(ffprobe, clean_wav)
                line_words = remap_words(res.words, prepared)
                shifted: list[dict] = []
                if line_words:
                    # Mốc API tính trên audio gốc → chia cho hệ số atempo rồi cộng vị trí câu trong tập.
                    shifted = shift_words(line_words, cursor, speed, limit=dur)
                    ep_words.extend(shifted)
                else:
                    words_complete = False

                sc_caps.append({
                    "text": line.get("cap", ""),
                    "hl": line.get("hl", []),
                    "start": round(cursor, 3),
                    "end": round(cursor + dur, 3),
                    "hideCaption": bool(line.get("hideCaption", False)),
                    "pose": line.get("pose"),  # tư thế linh vật (khuôn "stack")
                    # mốc bắt đầu từng chữ đã đọc → phụ đề khuôn "stack" sáng dần theo nhịp giọng
                    "wordTimes": [w["start"] for w in shifted] or None,
                    "tokenTimes": caption_token_times(line.get("cap", ""), shifted),
                })
                concat_files.append(clean_wav)
                cursor += dur

                line_gap = float(ep.get("line_gap", 0.35))
                pause_sec = line_gap if li_idx < len(lines) - 1 else float(sc.get("pause_after", 0.65))
                sil_wav = tmp_dir / f"sil_{idx:02d}.wav"
                run_cmd([ffmpeg, "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", f"{pause_sec:.3f}", str(sil_wav)])
                concat_files.append(sil_wav)
                cursor += pause_sec

            out_scenes.append({
                "id": sc["id"],
                "badge": sc.get("badge", ""),
                "layout": sc["layout"],
                "title": sc.get("title", ""),
                "highlightTitle": sc.get("highlightTitle", ""),
                "start": sc_start,
                "end": round(cursor, 3),
                "data": sc.get("data", {}),
                "captions": sc_caps,
                "sfx": sc.get("sfx", "none"),
                "pose": sc.get("pose"),
            })

        list_txt = tmp_dir / "concat.txt"
        with open(list_txt, "w", encoding="utf-8") as f:
            for cf in concat_files:
                f.write(f"file '{str(cf).replace(chr(92), '/')}'\n")

        audio_name = f"voice_{ep_id}.mp3"
        voice_mp3 = PUBLIC_DIR / audio_name
        run_cmd([
            ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", str(list_txt),
            "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "48000", str(voice_mp3),
        ])
        shutil.rmtree(tmp_dir, ignore_errors=True)

        total_dur = round(get_duration(ffprobe, voice_mp3), 3)

        # Mốc từng chữ: ưu tiên mốc ElevenLabs; thiếu (VieNeu / API không trả) → Whisper dự phòng.
        words_path = ep_dir / f"{ep_id}_words.json"
        words_source = "none"
        if args.words == "auto" and words_complete and ep_words:
            words_source = f"{tts.name}-alignment"
            with open(words_path, "w", encoding="utf-8") as f:
                json.dump({"source": words_source, "duration": total_dur, "word_count": len(ep_words),
                           "words": ep_words}, f, ensure_ascii=False, indent=2)
        elif args.words in ("auto", "whisper"):
            words_source = f"whisper-{args.whisper_model}"
            run_cmd([sys.executable, str(REPO_ROOT / "pipeline" / "transcribe_words.py"),
                     str(voice_mp3), str(words_path), "--model", args.whisper_model])
        print(f"  [WORDS] {ep_id}: {words_source}" + (f" → {words_path.name}" if words_source != "none" else ""))
        props_path = ep_dir / f"{ep_id}_rendered_props.json"
        with open(props_path, "w", encoding="utf-8") as f:
            json.dump({
                # Khuôn dựng: "classic" (mặc định) hoặc "stack"; theme "light" | "navy" (khuôn stack).
                "style": ep.get("style", "classic"),
                "theme": ep.get("theme", "light"),
                "seriesLabel": ep.get("seriesLabel"),
                "mascot": ep.get("mascot"),
                "audioFile": audio_name,
                "hasBgm": has_bgm,
                "totalDuration": total_dur,
                "wordsFile": words_path.name if words_source != "none" else None,
                "scenes": out_scenes,
            }, f, ensure_ascii=False, indent=2)

        tts_sec = round(time.time() - t_tts, 1)
        print(f"  [TTS] {ep_id} = {total_dur:.2f}s (thu xong trong {tts_sec}s)")
        prepared_jobs.append({
            "id": ep_id,
            "ep_dir": ep_dir,
            "props_path": props_path,
            "voice_mp3": voice_mp3,
            "duration": total_dur,
            "tts_sec": tts_sec,
            "scene_spans": [(sc["start"], sc["end"]) for sc in out_scenes],
        })

    if hasattr(tts, "chars_sent"):
        print(f"  [TTS] Đã gửi {tts.chars_sent} ký tự văn bản tới {tts.name} (chưa tính previous_text/next_text)")
    if isinstance(tts, CachedTTS):
        print(f"  [TTS] Đệm giọng: dùng lại {tts.cache_hits} câu, thu mới {tts.cache_misses} câu")
    # Giải phóng bộ nhớ TTS trước khi dựng hình Remotion
    if hasattr(tts, "close"):
        tts.close()
    del tts

    if args.tts_only:
        for job in prepared_jobs:
            kept = job["ep_dir"] / f"voice_{job['id']}.mp3"
            shutil.copyfile(job["voice_mp3"], kept)
            job["voice_mp3"].unlink()
            print(f"  [TTS-ONLY] {job['id']}: {job['duration']:.2f}s → {kept}")
        print("Đã dừng sau Pha 1 (--tts-only). Chạy lại không cờ này để dựng hình; câu không đổi sẽ lấy từ đệm.")
        return

    # ============================================================
    # PHA 2: DỰNG HÌNH REMOTION + ĐÓNG GÓI 3 GIÂY + ẢNH LƯỚI 9 KHUNG
    # ============================================================
    print(f"\n=== [PHA 2/2] Dựng hình & đóng gói {len(prepared_jobs)} tập ===")
    summary = []

    for job in prepared_jobs:
        ep_id = job["id"]
        ep_dir = job["ep_dir"]
        raw_mp4 = ep_dir / f"_{ep_id}_raw.mp4"
        final_mp4 = ep_dir / f"{ep_id}.mp4"
        qc_jpg = ep_dir / "qc_sheet.jpg"

        t_ren = time.time()
        run_cmd([
            npx_cmd, "remotion", "render", "src/index.ts", "Video-Series",
            str(raw_mp4),
            f"--props={str(job['props_path'])}",
            "--codec=h264",
            "--pixel-format=yuv420p",
            f"--concurrency={args.concurrency}",
        ], cwd=TEMPLATE_DIR)
        ren_sec = round(time.time() - t_ren, 1)

        # Đóng gói 1 nhịp (-c:v copy) gắn đủ 3 thẻ màu BT.709 + cân âm lượng -14.5 LUFS (loudnorm 2 lượt)
        t_mas = time.time()
        run_cmd([
            ffmpeg, "-y", "-i", str(raw_mp4),
            "-c:v", "copy",
            "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0",
            "-c:a", "aac", "-ar", "48000", "-b:a", "192k",
            "-af", loudnorm_two_pass(ffmpeg, raw_mp4),
            "-movflags", "+faststart",
            "-shortest",  # tiếng AAC không dài hơn hình
            str(final_mp4),
        ])
        mas_sec = round(time.time() - t_mas, 1)

        # Dọn file tạm để giữ template/public luôn siêu nhẹ
        if raw_mp4.exists():
            raw_mp4.unlink()
        if job["voice_mp3"].exists():
            job["voice_mp3"].unlink()

        # Ảnh lưới 9 khung (3x3): 7 khung chia đều phần trước cảnh kết + mốc ĐẦU và mốc CUỐI cảnh kết
        # (luật QA: phải soi cả hai mốc của cảnh kết để bắt lỗi đè phụ đề/CTA).
        stamps = qc_timestamps(job["duration"], job.get("scene_spans"))
        frames_dir = ep_dir / "_qc_frames"
        frames_dir.mkdir(exist_ok=True)
        for i, ts in enumerate(stamps):
            run_cmd([ffmpeg, "-y", "-ss", f"{ts:.3f}", "-i", str(final_mp4), "-frames:v", "1",
                     "-vf", "scale=360:-1", "-q:v", "3", str(frames_dir / f"f_{i:02d}.jpg")])
        run_cmd([ffmpeg, "-y", "-i", str(frames_dir / "f_%02d.jpg"), "-vf", "tile=3x3",
                 "-frames:v", "1", "-q:v", "3", str(qc_jpg)])
        shutil.rmtree(frames_dir, ignore_errors=True)
        print(f"  [QC] qc_sheet mốc (s): {', '.join(f'{t:.2f}' for t in stamps)}")

        probe_v = run_cmd([
            ffprobe, "-v", "error", "-select_streams", "v:0",
            "-show_entries", "stream=width,height,pix_fmt,color_range,color_space,color_transfer,color_primaries",
            "-of", "compact=p=0:nk=0", str(final_mp4),
        ]).stdout.strip()

        ebur = run_cmd([
            ffmpeg, "-i", str(final_mp4), "-filter_complex", "ebur128=peak=true", "-f", "null", "-",
        ]).stderr
        i_match = re.findall(r"I:\s*(-?\d+\.\d+)\s*LUFS", ebur)
        tp_match = re.findall(r"Peak:\s*(-?\d+\.\d+)\s*dBFS", ebur)

        item = {
            "id": ep_id,
            "mp4": str(final_mp4),
            "qc_sheet": str(qc_jpg),
            "duration": job["duration"],
            "video_meta": probe_v,
            "lufs": i_match[-1] if i_match else "?",
            "peak": tp_match[-1] if tp_match else "?",
            "tts_sec": job["tts_sec"],
            "render_sec": ren_sec,
            "master_sec": mas_sec,
        }
        summary.append(item)
        print(f"  [DONE] {ep_id} | {job['duration']}s | I={item['lufs']} LUFS | Peak={item['peak']} dBFS | Render={ren_sec}s | Master={mas_sec}s")

    print(f"\n=== HOÀN TẤT {len(summary)} TẬP TRONG {time.time() - t_all:.1f}s ===")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
