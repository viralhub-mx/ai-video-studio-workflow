/**
 * theme.ts — Đổi toàn bộ nhận diện kênh tại đúng 1 file này.
 * Bộ nhận diện hiện tại: Học viện Ecom (kênh JNT).
 * (AI cũng có thể tự cập nhật file này ở Khâu 0.2 sau khi phân tích 3–5 video mẫu của bạn.)
 */

// 4 màu nhận diện Học viện Ecom (Sếp chốt) — mọi màu bên dưới đều lấy từ đây.
const BRAND = {
  navy: '#042d84', // xanh đậm — nền chính, chữ đậm trên thẻ sáng
  blue: '#0570d0', // xanh — viền thẻ, ô số, ý tích cực
  yellow: '#ffd040', // vàng nhấn — badge, chữ nhấn, câu chốt
  sky: '#d0e2f3', // xanh nhạt — chữ phụ trên nền đậm, viền nhẹ
};

export const THEME = {
  brand: BRAND,

  // Phông nội dung (phụ đề, mô tả, thẻ): Be Vietnam Pro — đủ dấu tiếng Việt, OFL.
  fontFamily: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif",
  // Phông tiêu đề (tiêu đề cảnh, số liệu lớn, câu chốt): Oswald — condensed đậm, đủ dấu tiếng Việt, OFL.
  headingFontFamily: "'Oswald', 'Be Vietnam Pro', sans-serif",
  headingFontWeight: 700, // Oswald tối đa 700; đặt cao hơn trình duyệt sẽ tự làm đậm giả

  // Phông nạp từ file trong template/public/fonts/ (xem src/fonts.ts và public/fonts/README.md).
  // Tên `family` ở đây phải khớp tên trong fontFamily / headingFontFamily.
  fontFaces: [
    { family: 'Oswald', file: 'Oswald-Variable.ttf', weight: '200 700' },
    { family: 'Be Vietnam Pro', file: 'BeVietnamPro-Regular.ttf', weight: '400' },
    { family: 'Be Vietnam Pro', file: 'BeVietnamPro-Bold.ttf', weight: '700' },
    { family: 'Be Vietnam Pro', file: 'BeVietnamPro-ExtraBold.ttf', weight: '800' },
    { family: 'Be Vietnam Pro', file: 'BeVietnamPro-Black.ttf', weight: '900' },
  ] as Array<{ family: string; file: string; weight?: string; style?: string }>,

  colors: {
    bg: BRAND.navy,
    cardBg: '#FFFFFF',
    inkLight: '#FFFFFF',
    mutedLight: BRAND.sky,
    inkDark: BRAND.navy,
    mutedDark: BRAND.blue,
    primary: BRAND.blue, // viền thẻ, ô số thứ tự
    accent: BRAND.yellow, // 1 màu nhấn chính duy nhất (badge, câu chốt)
    accentBright: BRAND.yellow, // chữ nhấn trong phụ đề & tiêu đề
    positive: BRAND.blue, // ý đúng / kết quả tốt (thay xanh lá của mẫu cũ)
    negative: '#E5484D', // CHỈ dùng cho dấu sai (✕) / rủi ro
    captionBg: 'rgba(2, 22, 66, 0.90)', // sẫm hơn nền navy để phụ đề tách khỏi nền
    captionBorder: 'rgba(208, 226, 243, 0.28)', // BRAND.sky mờ
  },

  // Hiệu ứng nền & chuyển cảnh
  canvas: {
    showGraphGrid: true,
    gridLine: 'rgba(208, 226, 243, 0.10)', // BRAND.sky mờ
    gridLineFine: 'rgba(208, 226, 243, 0.04)',
    glowColor: 'rgba(5, 112, 208, 0.45)', // BRAND.blue
    fadeFrames: 12, // Số khung hình chuyển cảnh mờ êm ái (30fps => 0.4s)
  },

  // Âm lượng nền & tiếng động nhẹ
  audio: {
    bgmVolume: 0.14,
    sfxTachVolume: 0.22,
    sfxTingVolume: 0.40,
  },

  // Vùng an toàn TikTok / Reels / Shorts (khung 1080x1920)
  safeZone: {
    topBadgeY: 190,
    captionBottom: 455,
  },
};
