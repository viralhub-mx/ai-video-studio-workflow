# Linh vật (mascot) — chỗ đặt bộ ảnh chính thức

Bộ hiện tại: **Cú giáo sư Ecom** (Sếp chọn 17/12/2026) — 8 PNG nền trong suốt 1024×1024 trong thư mục này.
- Nguồn: ảnh do AI tạo bằng `gpt-image-2.6-sunburst` qua 9router, ngày 2026-12-17; đã phóng 2,1 lần nên nét hơi mềm,
  có thể được thay bằng bản nét hơn **cùng tên file** (không cần sửa kịch bản).
- Bộ này đã vẽ sẵn biểu tượng cảm xúc (?, !!, bóng đèn, tim) → kịch bản đặt `"icons": false`.
- `idle` cầm thùng hàng có khiên dấu tích (hợp câu mở); `sign` cầm **biển trống** → ghi chữ bằng `"signText"` (vd. `"BÌNH LUẬN\nBẢNG"`),
  vùng biển mặc định `[0.31, 0.575, 0.38, 0.235]` (x, y, rộng, cao theo tỉ lệ ảnh), đổi bằng `"signBox"` nếu thay bộ ảnh khác.
- Không có PNG (hoặc `"mode": "svg"`) → khuôn tự vẽ hình giữ chỗ bằng SVG (túi mua hàng màu kênh, `src/Mascot.tsx`).

Khi có bộ ảnh: đặt PNG nền trong suốt, cùng khung (khuyên dùng vuông 1024×1024, nhân vật đứng giữa, chân chạm đáy),
đặt tên đúng tư thế, rồi thêm vào kịch bản: `"mascot": {"mode": "png"}`.

- Tư thế nào **chưa có file** thì khuôn tự dùng hình giữ chỗ SVG cho tư thế đó (bộ ảnh vẽ dở vẫn dựng được).
- Khuôn vẽ thêm **biểu tượng cảm xúc nhỏ** cạnh đầu linh vật: question → "?", surprise → "!!", idea → bóng đèn,
  heart → tim, point → lấp lánh. Nếu bộ PNG đã vẽ sẵn các biểu tượng này thì đặt `"mascot": {"mode": "png", "icons": false}`.
- Thư mục khác `public/mascot/`: `"dir": "ten-thu-muc"`.
- Kịch bản gán tư thế cho từng câu bằng `"pose"` trong mỗi dòng `lines[]`.

| File | Tư thế | Dùng khi lời thoại… |
|---|---|---|
| idle.png | đứng thường | dẫn ý bình thường |
| question.png | dấu hỏi "?" | đặt câu hỏi, vấn đề |
| surprise.png | "!!" ngạc nhiên | số liệu bất ngờ |
| point.png | chỉ tay | giới thiệu thẻ/ý mới |
| magnify.png | kính lúp | soi chi tiết, kiểm tra |
| idea.png | bóng đèn | mẹo, giải pháp |
| heart.png | thả tim | cảm xúc, cảm ơn |
| sign.png | giơ biển | lời mời nhận tài liệu ở cuối |

Không dùng nhân vật của kênh khác. Nếu thuê vẽ: cần giấy chuyển nhượng quyền sử dụng.
