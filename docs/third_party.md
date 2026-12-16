# Mã nguồn bên thứ ba (hệ sinh thái khuyên dùng trong README)

Clone nông (`--depth 1`, không submodule, tắt hook) vào `.tools/third_party/<tên>` — thư mục đã `.gitignore`, **không** đưa vào repo.
Chỉ đọc file; **không chạy** script cài đặt/kiểm tra nào của các repo này, **không** cài skill vào `~/.claude` hay global.
Ngày kiểm: 2026-12-16.

| Repo | Commit (HEAD) | Ngày commit | Giấy phép | Cách dùng trong dự án |
|---|---|---|---|---|
| [wyzowl/sfx-kit](https://github.com/wyzowl/sfx-kit) | `92780e7ab0cdfb557497a988089c47f46e8c7412` | 2026-10-20 | CC0 1.0 | Chép 11 file WAV cần dùng vào `template/public/sfx/` (ghi công trong `template/public/sfx/README.md`) |
| [blader/humanizer](https://github.com/blader/humanizer) | `a7d8ee075f06e624024beac0d4485b179a5e16ab` | 2026-12-13 | MIT (© 2025 Siqi Chen) | Tài liệu tham chiếu Khâu 2: đọc `SKILL.md` (26 mẫu văn AI), áp nguyên tắc khi viết/sửa kịch bản |
| [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | `913b9028f33948979784d5fe012f604d42eb9b7c` | 2026-12-14 | MIT (© 2025 Corey Haines) | Tài liệu tham chiếu Khâu 1–2: chỉ đọc `skills/social`, `skills/video`, `skills/copywriting`, `skills/lead-magnets`, `skills/marketing-psychology` |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | `8a9a8fb3f84407b68d294295d383e8d42eafb05d` (chỉ `ls-remote`) | — | Apache 2.0 | **Không cài.** Chỉ khảo sát README: dựng video từ HTML/GSAP, cần Node ≥ 22.19; Remotion hiện có đã đủ cho dạng video thẻ + phụ đề + linh vật |

## Kết quả soát chuỗi cung ứng

Đã quét: file script (`*.sh`, `*.py`, `*.js`, `*.mjs`), `package.json`, lệnh mạng/cài đặt trong `*.md`, ký tự vô hình
(zero-width, bidi, Unicode tag) trong `*.md/json/txt/yaml` → **0 file có ký tự ẩn**.

- **sfx-kit:** chỉ dữ liệu (WAV + JSON + MD), không có mã chạy. Không có gì đáng ngờ.
- **humanizer:** `package.json` không có `scripts` (không postinstall). Có `scripts/validate-package.py` (chỉ để tác giả kiểm gói — không chạy).
  README hướng dẫn `npx skills add ... --global` → **không làm** (cài global, gọi mạng).
- **marketingskills — cần lưu ý:**
  - `tools/clis/*.js` (72 file) là client gọi API bên thứ ba (semrush, ahrefs, hunter, apollo, linkedin, clearbit, google-analytics…), cần khoá API và **gửi dữ liệu ra ngoài**. Không dùng.
  - Nhiều tài liệu tham chiếu kèm công thức `curl` tới Reddit, Hacker News, Bluesky, Google News (vd. `skills/social/references/listening.md`). Không chạy.
  - `partners.json` + README có liên kết tiếp thị liên kết (`?ref=marketingskills`) và danh sách "đối tác" → nội dung skill có thể thiên vị công cụ đối tác. Chỉ dùng phần nguyên tắc, không làm theo gợi ý công cụ.
  - `skills/video/SKILL.md` gợi ý `npx hyperframes init` / `npx create-video@latest` → không chạy.

## Nhạc nền & ảnh (Pixabay Music / Pexels / Unsplash)

- Chưa tải file nào. Pexels và Unsplash có API cần khoá; Pixabay có API ảnh/video cần khoá.
  **TODO(Sếp):** quyết định dùng API (cấp khoá) hay tải tay qua trình duyệt. Không tự tạo tài khoản.
- Khi tải tay: ghi **nguồn (link trang file) + giấy phép + ngày tải** cho từng file vào `asset_manifest.json` của tập (Khâu 3).
  Giấy phép phải kiểm trên chính trang tải tại thời điểm tải, không ghi theo trí nhớ.
