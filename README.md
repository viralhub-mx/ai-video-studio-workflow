# AI Short Video Factory (Knowledge Series Edition · v3.3)

> Hệ thống sản xuất **video ngắn chia sẻ kiến thức (9:16 · 45–60 giây)** theo mô hình **Xưởng phim AI 6 Khâu (Đội Làm ↔ Đội Soi độc lập ở từng khâu)**, chạy 100% trên máy cá nhân với chi phí dựng **0 đồng**.

---

## Hệ thống này làm được gì?

Thay vì một đoạn code làm video cứng nhắc, kho này được thiết kế như một **trợ lý dựng xưởng video có thể cá nhân hóa cho bất kỳ kênh chia sẻ kiến thức nào**:

1. **Khâu 0 — Tự học gu chủ kênh (chỉ làm 1 lần khi mới tải về):**
   - **Phỏng vấn nhanh (Grill-me):** AI hỏi 6 câu để hiểu rõ lĩnh vực, đối tượng khán giả, tông giọng và cách xưng hô của bạn.
   - **Học phong cách từ 3–5 video mẫu:** Bạn thả 3–5 video mình thích vào `workspace/reference-videos/`, AI tự trích khung hình, phân tích màu sắc, bố cục, tốc độ đọc và tự cập nhật file `template/src/theme.ts`.
   - **Hoạch định cả Mùa (5–10 tập):** Lên lộ trình nhiều tập liền mạch từ cơ bản đến nâng cao trước khi viết kịch bản.

2. **Quy trình sản xuất 6 Khâu chuẩn (v3.3):**
   - **Khâu 1 · Nghiên cứu & Chốt phong cách:** Nghiên cứu chủ đề, thị hiếu người xem, số liệu thật và phản biện độc lập trước khi viết.
   - **Khâu 2 · Viết kịch bản & Khử văn AI:** Viết kịch bản `.json`, lọc mùi văn AI cho tự nhiên như người thật nói chuyện (tham chiếu `blader/humanizer`), có vai Phản biện (Critic) chấm độc lập `≥ 85/100`.
   - **Khâu 3 · Phòng Đạo cụ & Tư liệu (100% Asset Pack + Asset QA):**
     - Gom đủ ảnh chụp thật / logo thật sạch watermark (Pixabay, Pexels, Unsplash, Pinterest).
     - Thu giọng AI **ElevenLabs** (mặc định, có mốc từng chữ) hoặc **VieNeu-TTS** offline (48kHz, dự phòng), hoặc dùng giọng thu thật của bạn.
     - Chạy **Whisper (`faster-whisper`)** qua `pipeline/transcribe_words.py` để đo mốc thời gian **chính xác tới từng chữ (mili-giây)**.
     - Chuẩn bị nhạc nền thật không bản quyền (**Pixabay Music**) và tiếng động phòng thu CC0 (**`wyzowl/sfx-kit`**).
   - **Khâu 4 · Dựng hình mặc định bằng Remotion + Whisper & Đóng gói FFmpeg:**
     - **Remotion + Whisper** làm động cơ mặc định cho **cả video cơ bản lẫn nâng cao** (phụ đề chạy sáng màu từng chữ, chuyển động đa dạng có kiểm soát, biểu đồ số liệu động, đồ họa 3D hoặc chạy hàng loạt từ Excel/CSV).
     - Đóng gói FFmpeg 1 lượt `-c:v copy` (~3 giây/video) đạt chuẩn màu **`bt709`** và âm lượng **`-14.5 LUFS` / `-2.0 dBFS`**.
     - *(Tùy chọn bổ trợ: hỗ trợ thêm `HyperFrames` nếu bạn cần quay nhanh web-capture hoặc dựng lại video talking-head).*
   - **Khâu 5 · Kiểm duyệt Thành phẩm Độc lập (Final QA):** Tự xuất **1 tấm Ảnh lưới 9 khung** (soi đủ cả đầu & cuối cảnh kết) + đo thông số kỹ thuật, đạt `≥ 85/100` mới trình bạn duyệt.
   - **Khâu 6 · Chốt Phát hành:** Chỉ đẩy sang `workspace/02_finals/` khi bạn bấm duyệt, kèm caption/hashtag và cập nhật sổ chống lỗi.

---

## Hệ sinh thái mã nguồn mở khuyên dùng kèm theo
- **Giọng đọc tiếng Việt tự nhiên:** `pnnbao97/VieNeu-TTS`
- **Chấm mốc phụ đề từng chữ siêu nhẹ trên CPU:** `SYSTRAN/faster-whisper` *(đã tích hợp sẵn trong `pipeline/transcribe_words.py`)*
- **Kho 320 tiếng động phòng thu CC0:** `wyzowl/sfx-kit`
- **Khử mùi văn AI cho kịch bản tự nhiên:** `blader/humanizer`
- **Kỹ năng chiến lược nội dung & viết Hook/CTA:** `coreyhaines31/marketingskills`
- **Nhạc nền & ảnh thật miễn phí bản quyền:** Pixabay Music, Pexels, Unsplash

---

## Cấu trúc thư mục

```text
ai-short-video-factory/
├── AGENTS.md                        ← File "Tổng đạo diễn" quy trình 6 Khâu v3.3 cho AI đọc đầu tiên
├── README.md                        ← Hướng dẫn sử dụng
├── LICENSE                          ← Giấy phép MIT
├── .gitignore                       ← Chặn file nặng (.mp4, .wav) & dữ liệu riêng tư
│
├── prompts/                         ← Bộ luật vận hành 6 khâu (trung lập 100%)
│   ├── 00-onboarding-interview.md   ← Phỏng vấn hiểu gu chủ kênh (Grill-me)
│   ├── 00b-style-extractor.md       ← Mổ xẻ 3–5 video mẫu → tự cập nhật theme.ts
│   ├── 00c-series-planner.md        ← Hoạch định chuỗi 5–10 tập liền mạch
│   ├── 01-script-rules.md           ← Quy tắc viết kịch bản 45–60s ra định dạng JSON
│   ├── 02-critic-review.md          ← Bảng phản biện độc lập (có mục khử mùi văn AI)
│   ├── 02b-asset-pack-checklist.md  ← Bảng kiểm kê 100% Đạo cụ & Tư liệu (Khâu 3 + Asset QA)
│   ├── 03-qc-checklist.md           ← Bảng kiểm duyệt Final QA 4 tiêu chí / 100 điểm
│   └── ANTI_PATTERNS.md             ← Sổ tay các lỗi cấm kỵ đã rút kinh nghiệm
│
├── template/                        ← Khuôn đúc video Remotion dùng chung (mặc định)
│   ├── src/
│   │   ├── theme.ts                 ← Đổi màu chủ đạo, phông chữ, phong cách tại 1 chỗ
│   │   ├── VideoTemplate.tsx        ← 7 bố cục (Hook, 4 ô, So sánh, Quy trình, Chốt ấm, CTA)
│   │   ├── Root.tsx
│   │   └── index.ts
│   └── public/                      ← Chứa tiếng động ngắn + nhạc nền Pixabay tự chọn
│
├── pipeline/                        ← Cỗ máy tự động chạy trên máy cá nhân
│   ├── run_batch.py                 ← Thu giọng → Dựng Remotion → Đóng gói 3s → Ảnh lưới QC
│   ├── transcribe_words.py          ← Whisper (faster-whisper) chấm mốc thời gian từng chữ
│   ├── extract_style_frames.py      ← Trích ảnh lưới từ 3–5 video mẫu để AI học phong cách
│   └── requirements.txt
│
├── examples/                        ← Ví dụ mẫu trung lập để chạy thử ngay
│   └── sample_episode.json
│
└── workspace/                       ← Dữ liệu riêng trên máy bạn (được .gitignore bảo vệ)
    ├── channel-profile.example.md   ← Mẫu hồ sơ kênh
    ├── reference-videos/            ← Thả 3–5 video đúng gu của bạn vào đây
    ├── 01_drafts/                   ← Nơi AI tự do dựng nháp và sửa lỗi
    └── 02_finals/                   ← Nơi lưu bản chốt sau khi bạn duyệt
```

---

## Cài đặt & Chạy thử trong 3 phút

### Yêu cầu công cụ nền (miễn phí, cài 1 lần)
- **Python 3.10 – 3.12** (macOS: xem mục Apple Silicon bên dưới)
- **Node.js 20+**
- **FFmpeg** (đã thêm vào biến môi trường `PATH`, hoặc cấu hình qua biến `FFMPEG_PATH` / `FFPROBE_PATH`)

### Bước 1 · Cài thư viện
```bash
# 1. Cài thư viện Python (VieNeu-TTS dự phòng + faster-whisper + fontTools + xử lý âm thanh)
pip install -r pipeline/requirements.txt

# 2. Cài thư viện cho Khuôn đúc Remotion
cd template
npm install
cd ..
```

### Cài trên macOS Apple Silicon (đã kiểm chứng trên Mac M4, macOS 27, 16 GB RAM)
Python hệ thống của macOS là 3.9 — **quá cũ** (`vieneu` dùng cú pháp `match`, cần ≥ 3.10). Mọi thứ cài **ngay trong thư mục repo**, không sudo, không cài global:

| Thư mục (đã .gitignore) | Nội dung |
|---|---|
| `.tools/bin/uv` | Bản `uv` độc lập (tải từ https://github.com/astral-sh/uv/releases, `uv-aarch64-apple-darwin.tar.gz`) |
| `.tools/python/` | CPython 3.12 do uv quản lý (`UV_PYTHON_INSTALL_DIR`) |
| `.tools/uv-cache/` | Cache gói của uv (`UV_CACHE_DIR`) |
| `.venv/` | Môi trường Python của dự án (trỏ vào `.tools/python`) |

```bash
# FFmpeg + Node 20+ (Homebrew) — nếu máy chưa có
brew install ffmpeg node

# Python 3.12 + venv cục bộ
export UV_PYTHON_INSTALL_DIR="$PWD/.tools/python" UV_CACHE_DIR="$PWD/.tools/uv-cache"
.tools/bin/uv venv --python 3.12 .venv
.tools/bin/uv pip install --python .venv/bin/python -r pipeline/requirements.txt

npm --prefix template install
npm --prefix template run typecheck
.venv/bin/python -m unittest discover -s pipeline/tests -v

# Giọng mặc định ElevenLabs (cần khoá) — hoặc thêm --tts-engine vieneu để chạy offline
.venv/bin/python pipeline/run_batch.py --input examples/sample_episode.json
```
- Lần đầu dùng VieNeu/Whisper sẽ tải model về cache HuggingFace (`~/.cache/huggingface`, đổi bằng `HF_HOME`):
  VieNeu-TTS v3 Turbo ~988 MB + bộ mã hoá âm thanh ~173 MB + faster-whisper `small` ~927 MB. `HF_TOKEN` chỉ để tải nhanh hơn.
- Không cần GPU: VieNeu chạy ONNX trên CPU; Whisper chạy CPU int8 (có thể thử `--device mps --compute-type float16`).
- Phông chữ: Remotion chỉ thấy phông đã cài hoặc phông khai báo trong `THEME.fontFaces` (file trong `template/public/fonts/`, xem README ở đó). Kiểm dấu tiếng Việt: `.venv/bin/python pipeline/check_font_glyphs.py template/public/fonts/*.ttf`.

### Giọng đọc: ElevenLabs (mặc định) và VieNeu (dự phòng)
Cấu hình giọng nằm trong **`pipeline/config/tts.json`** (không chôn trong code):

| Mục | Giá trị mặc định (Sếp chốt tạm) | Biến môi trường ghi đè |
|---|---|---|
| `voice_id` | `ueSxRO0nLF1bj93J2hVt` (Trung Caha) | `ELEVENLABS_VOICE_ID` hoặc `--voice-id` |
| `model_id` | `eleven_v4` | `ELEVENLABS_MODEL_ID` |
| `output_format` | `mp3_44100_192` (cần gói Creator trở lên) | `ELEVENLABS_OUTPUT_FORMAT` |
| `voice_settings` | stability 0.65, similarity_boost 0.8, style 0.05, use_speaker_boost true | `ELEVENLABS_VOICE_SETTINGS` (chuỗi JSON) |
| `speed_factor` | `1.10` | `ELEVENLABS_SPEED_FACTOR` hoặc `--speed` |

- **Tốc độ:** `eleven_v4` bỏ qua `voice_settings.speed` (đã thử 1.0 và 1.2, độ dài như nhau), nên tốc độ làm ở hậu kỳ:
  FFmpeg `atempo=speed_factor` (giữ cao độ) cho từng câu. Mốc chữ từ API được **chia cho `speed_factor`** rồi cộng vị trí câu, nên phụ đề vẫn khớp.
- **Bảng phát âm:** `pipeline/config/pronunciations.json` thay chữ **trước khi gửi TTS** (khớp theo ranh giới từ, không phân biệt hoa thường; khoá `from` phải là 1 từ).
  Mục đầu: `Ecom → E-com`. Phụ đề và chữ trên hình **vẫn dùng văn bản gốc**; mốc chữ trả về được ánh xạ lại từ gốc (`Ecom`).
- **Mốc từng chữ:** lấy từ endpoint `with-timestamps`; thiếu hoặc lệch số từ → tự chạy Whisper (`--words whisper` để buộc dùng Whisper, `--words none` bỏ qua). Mỗi tập xuất `<id>_words.json`.
- **Khoá API:** chỉ nạp lúc chạy, không ghi vào repo/kịch bản/log. Dùng `--env-file <file secrets.env>`: script chỉ nạp các biến `ELEVENLABS_*`, không in giá trị (log chỉ in tên biến; `repr` của engine che khoá thành `***`).
  Trên máy M4: `--env-file /Users/ViralHub-Universe/config/secrets.env`. Thiếu khoá → dừng (mã 2), gợi ý `--tts-engine vieneu`.
- **VieNeu (offline, không cần khoá):** `--tts-engine vieneu` (giọng, chế độ, `speed_factor` 0.97 trong mục `vieneu` của `tts.json`); mốc chữ lấy bằng Whisper.
- Lưu ý tài liệu ElevenLabs: `eleven_multilingual_v2` **không** có tiếng Việt; `eleven_v4`, `eleven_v3`, `eleven_flash_v2_5` có (`vi`).

```bash
# Tập mẫu ~30 giây cho kênh Học viện Ecom bằng giọng ElevenLabs thật
.venv/bin/python pipeline/run_batch.py --input examples/hvecom_sample.json \
  --env-file /Users/ViralHub-Universe/config/secrets.env --output-root <thư mục ra>
```
Kết quả đo lần chạy 2026-12-16 (giọng Trung Caha, atempo 1.10): video 31.5 giây, -14.9 LUFS, đỉnh -2.0 dBFS; 424 ký tự văn bản gửi đi,
tài khoản ghi nhận +187 ký tự; mốc phụ đề ElevenLabs lệch trung bình 92 ms so với Whisper chạy lại trên file cuối.

**Tiết kiệm ký tự và kiểm tư liệu trước khi dựng:**
- **Đệm giọng từng câu** (mặc định bật, `<output-root>/_tts_cache`): câu có cùng văn bản và cùng cấu hình giọng thì lấy lại audio gốc từ đệm, không gọi API. Sửa hình, đổi `--speed` hay `--trim-tail` không tốn ký tự; sửa một câu chỉ thu lại câu đó. Tắt bằng `--no-tts-cache`.
- `--tts-only`: chỉ thu giọng và mốc chữ, chép `voice_<id>.mp3` ra thư mục tập để Asset QA nghe/đo (Khâu 3), không dựng hình.
- `--trim-tail 0.06`: ElevenLabs để 0,2–0,6 s lặng ở đuôi mỗi câu. Cờ này cắt cứng phần lặng cuối file tại điểm hết tiếng (`silencedetect` -45 dB) + 0,06 s rồi fade 25 ms. **Không dùng `silenceremove`**, đầu câu và khoảng lặng giữa câu giữ nguyên.
- Đóng gói dùng loudnorm 2 lượt (đích -14,5 LUFS, đỉnh -2,3 để sau mã hoá AAC vẫn ≤ -2,0 dBFS). `qc_sheet.jpg` lấy mỗi cảnh ít nhất 1 khung, cộng mốc đầu và mốc cuối cảnh kết.

### Bước 2 · Chạy thử ví dụ mẫu có sẵn
```bash
# Xuất thử 1 tập mẫu trọn gói (giọng -> video Remotion -> master FFmpeg -> lưới QC)
python pipeline/run_batch.py --input examples/sample_episode.json

# (Tùy chọn) Chạy Whisper đo mốc từng chữ cho bất kỳ file giọng đọc / ghi âm nào
python pipeline/transcribe_words.py path/to/voice.mp3 workspace/01_drafts/whisper_words.json --model small
```

### Khuôn "stack" (reel 3 tầng: thẻ xếp chồng · phụ đề giữa · linh vật)
Đặt `"style": "stack"` trong kịch bản. Bố cục cố định, không cắt cảnh: trên ~40% là thẻ (thẻ mới trượt vào, thẻ cũ mờ/thu nhỏ),
giữa là phụ đề 1–2 dòng sáng theo nhịp đọc, dưới là linh vật đổi tư thế theo `pose` của từng câu.
- `"theme": "cream"` (nền kem #F1EEE7 lưới mờ, chữ đen, navy là màu nhấn duy nhất; vàng chỉ làm nền bút dạ/VS/sao), `"light"`, `"navy"`.
- Layout cảnh: `compare_count` (2 vế + VS, số tự đếm, số kiểu Việt `+34,75%`), `teaser` (gợi tò mò, ô 01..0N),
  `list_card` (số lớn + tiêu đề + pill + khung ảnh chụp thật; chưa có ảnh → ô "TODO ảnh chụp thật"),
  `gift` (thẻ quà: vài dòng đầu rõ, phần dưới mờ, nút "BẢN FULL Ở BÌNH LUẬN"),
  `cta_type` (ô nhập gõ từ khoá có con trỏ, câu hỏi + tim đếm số, pill "+ THEO DÕI"). Trường dữ liệu: đầu file `template/src/StackTemplate.tsx`.
- Linh vật: `"mascot": {"mode": "png"}` đọc `template/public/mascot/<tư thế>.png` (xem README ở đó); thiếu tư thế nào thì dùng hình giữ chỗ SVG.
- Kiểm khuôn: `npm --prefix template run typecheck && npm --prefix template test`.

### Bước 3 · Cá nhân hóa theo kênh của bạn (Khuyên dùng với Trợ lý AI)
Mở thư mục này trong một trợ lý AI (Antigravity, Cursor, Claude Code...), chỉ cần nhắn đúng 1 câu:

> *"Đọc `AGENTS.md` và bắt đầu Khâu 0: phỏng vấn hiểu gu kênh của mình, sau đó phân tích các video mẫu mình đã thả trong `workspace/reference-videos/` để cập nhật giao diện."*

---

## Giấy phép
Phát hành theo giấy phép **MIT** — bạn hoàn toàn tự do sử dụng, tùy biến, học hỏi và chia sẻ lại.
