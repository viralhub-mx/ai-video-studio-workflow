"""
Whisper Word-Level Timestamp Extractor (Phase 3 — Asset Production)
Uses faster-whisper (CTranslate2 INT8 on CPU) for fast, accurate word-level
timestamps (karaoke captions, exact SFX sync, and real-voice workflows).

Usage:
  python pipeline/transcribe_words.py <audio_path> <output_json> [--model small] [--language vi] [--prompt "domain terms"]
"""
import argparse
import json
import os
import subprocess
import time
import numpy as np
from faster_whisper import WhisperModel


def load_audio_ffmpeg(path: str, sr: int = 16000) -> np.ndarray:
    """Decode any audio/video to 16kHz mono float32 via FFmpeg (avoids PyAV version quirks)."""
    ffmpeg = os.environ.get("FFMPEG_PATH", "ffmpeg")
    cmd = [
        ffmpeg, "-nostdin", "-threads", "0",
        "-i", path,
        "-f", "f32le", "-ac", "1", "-acodec", "pcm_f32le", "-ar", str(sr),
        "-"
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
    return np.frombuffer(proc.stdout, np.float32)


def main():
    parser = argparse.ArgumentParser(description="Extract word-level timestamps with faster-whisper")
    parser.add_argument("audio", help="Path to input audio/video file (.mp3, .wav, .mp4)")
    parser.add_argument("output", help="Path to output JSON file")
    parser.add_argument("--model", default="small", help="Whisper model: tiny, base, small, medium, large-v3-turbo")
    parser.add_argument("--language", default="vi", help="Language code (e.g. vi, en)")
    parser.add_argument("--device", default="cpu", help="cpu (mặc định, int8) | mps (Apple Silicon, dùng với --compute-type float16) | cuda | auto")
    parser.add_argument("--compute-type", default="int8", help="int8 (mặc định cho CPU) | float16 | ...")
    parser.add_argument("--prompt", default="", help="Optional initial prompt with domain terms / brand names")
    args = parser.parse_args()

    t0 = time.time()
    print(f"[Whisper] Loading model '{args.model}' ({args.device} {args.compute_type})...")
    model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type, cpu_threads=os.cpu_count() or 4)
    print(f"[Whisper] Model loaded in {time.time() - t0:.1f}s. Decoding & transcribing: {args.audio}")

    t1 = time.time()
    audio_np = load_audio_ffmpeg(args.audio, sr=16000)
    segments, info = model.transcribe(
        audio_np,
        language=args.language,
        beam_size=5,
        word_timestamps=True,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 250},
        initial_prompt=args.prompt or None,
    )

    out_segments = []
    all_words = []
    for seg in segments:
        words = []
        for w in (seg.words or []):
            w_obj = {
                "word": w.word.strip(),
                "start": round(float(w.start), 3),
                "end": round(float(w.end), 3),
                "prob": round(float(w.probability), 3),
            }
            if w_obj["word"]:
                words.append(w_obj)
                all_words.append(w_obj)
        out_segments.append({
            "id": seg.id,
            "start": round(float(seg.start), 3),
            "end": round(float(seg.end), 3),
            "text": seg.text.strip(),
            "words": words,
        })

    elapsed = time.time() - t1
    payload = {
        "source": os.path.basename(args.audio),
        "model": args.model,
        "language": info.language,
        "duration": round(float(info.duration), 3),
        "transcribe_seconds": round(elapsed, 2),
        "word_count": len(all_words),
        "words": all_words,
        "segments": out_segments,
    }

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"[Whisper] DONE in {elapsed:.2f}s | Audio: {info.duration:.2f}s | Words: {len(all_words)} | Saved: {args.output}")


if __name__ == "__main__":
    main()
