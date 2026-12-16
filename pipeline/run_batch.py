"""
run_batch.py — Cỗ máy sản xuất hàng loạt video ngắn chia sẻ kiến thức (100% local).

Quy trình tối ưu 2 pha:
  - Pha 1: Nạp VieNeu-TTS MỘT LẦN và thu toàn bộ giọng đọc của cả lô khi CPU còn mát
           (KHÔNG dùng silenceremove, tốc độ mặc định 0.97x ấm áp, làm mượt 15ms/25ms).
  - Pha 2: Dựng hình bằng 1 Khuôn đúc Remotion dùng chung → Đóng gói FFmpeg 1 nhịp (-c:v copy,
           đủ 3 thẻ màu bt709 + cân âm lượng -14.5 LUFS) → Tự chụp 1 Ảnh lưới 9 khung QC.

Cách dùng:
  python pipeline/run_batch.py --input examples/sample_episode.json
  python pipeline/run_batch.py --input workspace/01_drafts/ --voice "Hải Đăng" --speed 0.97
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

import soundfile as sf
from vieneu import Vieneu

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
    parser.add_argument("--voice", default="Hải Đăng", help="Tên giọng preset của VieNeu-TTS")
    parser.add_argument("--speed", type=float, default=0.97, help="Tốc độ đọc (khuyên dùng 0.95 - 1.00)")
    parser.add_argument("--tts-mode", default="v3turbo", help="Chế độ VieNeu-TTS: v3turbo (mặc định, 48 kHz) hoặc v3nano (24 kHz, cho máy yếu)")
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
    print(f"=== [PHA 1/2] Nạp VieNeu-TTS ({args.voice}) cho {len(input_files)} tập ===")
    t0 = time.time()
    tts = Vieneu(mode=args.tts_mode)
    tts_sr = int(getattr(tts, "sample_rate", 48000))
    print(f"Đã nạp giọng đọc ({args.tts_mode}, {tts_sr} Hz) trong {time.time() - t0:.1f}s")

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

        for sc in ep["scenes"]:
            sc_start = round(cursor, 3)
            sc_caps = []
            lines = sc.get("lines", [])
            for li_idx, line in enumerate(lines):
                idx += 1
                raw_wav = tmp_dir / f"line_{idx:02d}_raw.wav"
                clean_wav = tmp_dir / f"line_{idx:02d}_clean.wav"
                audio = tts.infer(line["tts"], voice=args.voice)
                # Ghi đúng tần số mẫu của engine (v3turbo = 48 kHz, v3nano = 24 kHz);
                # ghi cứng 48000 sẽ làm giọng 24 kHz bị nhanh gấp đôi, méo cao độ.
                sf.write(str(raw_wav), audio, tts_sr)

                raw_dur = get_duration(ffprobe, raw_wav)
                target_dur = raw_dur / args.speed
                fade_out_start = max(0.05, target_dur - 0.025)
                # KHÔNG dùng silenceremove để giữ trọn âm cuối ấm áp
                af = f"atempo={args.speed:.2f},afade=t=in:st=0:d=0.015,afade=t=out:st={fade_out_start:.3f}:d=0.025"
                run_cmd([ffmpeg, "-y", "-i", str(raw_wav), "-af", af, "-ar", "48000", "-ac", "1", str(clean_wav)])
                dur = get_duration(ffprobe, clean_wav)

                sc_caps.append({
                    "text": line.get("cap", ""),
                    "hl": line.get("hl", []),
                    "start": round(cursor, 3),
                    "end": round(cursor + dur, 3),
                    "hideCaption": bool(line.get("hideCaption", False)),
                })
                concat_files.append(clean_wav)
                cursor += dur

                pause_sec = 0.35 if li_idx < len(lines) - 1 else float(sc.get("pause_after", 0.65))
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
        props_path = ep_dir / f"{ep_id}_rendered_props.json"
        with open(props_path, "w", encoding="utf-8") as f:
            json.dump({
                "audioFile": audio_name,
                "hasBgm": has_bgm,
                "totalDuration": total_dur,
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
        })

    # Giải phóng bộ nhớ TTS trước khi dựng hình Remotion
    del tts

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

        # Đóng gói 1 nhịp (-c:v copy) gắn đủ 3 thẻ màu BT.709 + cân âm lượng -14.5 LUFS
        t_mas = time.time()
        run_cmd([
            ffmpeg, "-y", "-i", str(raw_mp4),
            "-c:v", "copy",
            "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0",
            "-c:a", "aac", "-ar", "48000", "-b:a", "192k",
            "-af", "loudnorm=I=-14.5:TP=-2.0:LRA=7",
            "-movflags", "+faststart",
            str(final_mp4),
        ])
        mas_sec = round(time.time() - t_mas, 1)

        # Dọn file tạm để giữ template/public luôn siêu nhẹ
        if raw_mp4.exists():
            raw_mp4.unlink()
        if job["voice_mp3"].exists():
            job["voice_mp3"].unlink()

        # Tạo 1 tấm Ảnh lưới 9 khung (3x3) để kiểm lỗi siêu tiết kiệm token
        fps_sample = 9.0 / max(1.0, job["duration"])
        run_cmd([
            ffmpeg, "-y", "-i", str(final_mp4),
            "-vf", f"fps={fps_sample:.4f},scale=360:-1,tile=3x3",
            "-frames:v", "1", "-q:v", "3",
            str(qc_jpg),
        ])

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
