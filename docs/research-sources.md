# Nguồn nghiên cứu cho Khâu 1

## 1. Enrich Labs Virality — tham chiếu móc mở đầu & cấu trúc

- Trang: https://agent.enrichlabs.ai/virality/ — thư viện công khai các video ngắn vượt xa lượt xem thường lệ của tác giả, có ghi chú "vì sao viral".
- Nền tảng: TikTok, YouTube, Instagram, X, Reddit, LinkedIn. **Không có Facebook.**
- Không cần đăng nhập, không có API. **Đọc được bằng `curl`** (HTML dựng sẵn ở máy chủ, dữ liệu bài nằm trong luồng JSON của React Router).
- Lọc bằng tham số URL (kiểm ngày 2026-12-16):
  - Chủ đề: `niche=` — E-commerce là `dtc`; khác: `small_business`, `creator`, `fashion`, `beauty`, `food`, `tech`…
  - Kiểu mở đầu: `hook=` — `list`, `data`, `story`, `contrarian`, `question`, `social_proof`, `humor`, `announcement` (How-to: chưa tìm ra giá trị tham số; `how_to`/`howto`/`how-to` đều không lọc được).
  - Ví dụ: `https://agent.enrichlabs.ai/virality/?niche=dtc&hook=list`
- **Giới hạn khi dùng:**
  - Chỉ học **cấu trúc** (móc mở đầu, nhịp, cách trình bày). **Không chép nội dung.**
  - Ghi **link bài gốc** (TikTok/Instagram/YouTube), **không** trích trang Enrich làm nguồn số liệu.
  - Số view là "lúc Enrich thu thập" (trang ghi: *Numbers are as of when we found it*), phải ghi kèm ngày xem.
  - Không dùng để chứng minh số liệu thị trường.

## 2. Số liệu thị trường TMĐT Việt Nam

- **Metric.vn** (nền tảng dữ liệu TMĐT) — báo cáo năm/quý. Trang gốc trên brandsvietnam.com chặn tải tự động (HTTP 403);
  có thể đối chiếu qua báo đăng lại, ghi rõ **"Metric.vn, qua <báo>, <ngày>"**. Khi 2 báo lệch số → không dùng số đó.
- **Shopee Blog** (`shopee.vn/blog`) — tiêu chí Shop Yêu Thích/Shop Mall do Shopee đăng. Trong cùng 1 bài có thể có 2 bảng khác nhau;
  ưu tiên bảng "Điều kiện" chi tiết và ghi ngày bài.
- Blog bên thứ ba (BigSeller, GHN, Sapo…) chỉ để tìm hướng, **không** dùng làm nguồn số liệu khi chưa đối chiếu nguồn chính.
