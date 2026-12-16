# Phông chữ dùng khi render

Khai báo trong `src/theme.ts` → `fontFaces`; `src/fonts.ts` nạp bằng `@remotion/fonts`.
Chỉ dùng phông có giấy phép cho phép nhúng vào video thương mại và **đủ dấu tiếng Việt**.
Kiểm dấu: `.venv/bin/python pipeline/check_font_glyphs.py template/public/fonts/*.ttf`

## Phông đang dùng (bộ nhận diện Học viện Ecom)

| Vai trò | Phông | File | Giấy phép |
|---|---|---|---|
| Tiêu đề, số liệu lớn, câu chốt | Oswald (biến thiên 200–700) | `Oswald-Variable.ttf` | SIL OFL 1.1 — `OFL-Oswald.txt` |
| Nội dung, phụ đề, thẻ | Be Vietnam Pro 400/700/800/900 | `BeVietnamPro-*.ttf` | SIL OFL 1.1 — `OFL-BeVietnamPro.txt` |

Nguồn: kho `google/fonts` (thư mục `ofl/oswald`, `ofl/bevietnampro`), tải ngày 2026-12-16.

## Lý do chọn

- Sếp bỏ Bebas/Avo, cần phông giấy phép mở. Đã kiểm 4 ứng viên condensed: Anton, Oswald,
  Barlow Condensed (Bold/ExtraBold), Big Shoulders Display. **Cả 4 đều đủ 146/146 ký tự** tiếng Việt
  (đọc bảng cmap bằng fontTools, không dựa vào mô tả).
- So trực quan chữ HOA có dấu chồng (ĐẦU, QUẢNG, Ẩ, Ữ, Ặ, Ễ) ở cỡ lớn:
  - Anton: dấu bị ép thấp sát đầu chữ, khó đọc ở chữ hoa có 2 dấu.
  - Big Shoulders Display: nét mảnh và rất hẹp, kém rõ trên điện thoại.
  - Barlow Condensed ExtraBold: đẹp, dùng tốt — để làm phương án thay thế.
  - **Oswald: dấu tách rõ, nét đậm vừa, 1 file biến thiên phủ mọi độ đậm 200–700** → chọn.
- Be Vietnam Pro giữ làm phông nội dung: được thiết kế cho tiếng Việt, đủ dấu, đậm tới 900.

## Kết quả kiểm ký tự (12 nguyên âm × 6 dạng thanh + đ, hoa và thường = 146)

    BeVietnamPro-Black.ttf: 146/146 ký tự tiếng Việt — ĐỦ
    BeVietnamPro-Bold.ttf: 146/146 ký tự tiếng Việt — ĐỦ
    BeVietnamPro-ExtraBold.ttf: 146/146 ký tự tiếng Việt — ĐỦ
    BeVietnamPro-Regular.ttf: 146/146 ký tự tiếng Việt — ĐỦ
    Oswald-Variable.ttf: 146/146 ký tự tiếng Việt — ĐỦ
