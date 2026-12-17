# Linh vật (mascot) — chỗ đặt bộ ảnh chính thức

Hiện **chưa có hình chính thức**; khuôn "stack" tự vẽ hình giữ chỗ bằng SVG (túi mua hàng màu kênh, `src/Mascot.tsx`).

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
