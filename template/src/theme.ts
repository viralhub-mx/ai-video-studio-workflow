/**
 * theme.ts — Đổi toàn bộ nhận diện kênh tại đúng 1 file này.
 * (AI cũng có thể tự cập nhật file này ở Khâu 0.2 sau khi phân tích 3–5 video mẫu của bạn.)
 */
export const THEME = {
  // Phông chữ hiển thị (hỗ trợ đầy đủ dấu tiếng Việt)
  fontFamily:
    "'Be Vietnam Pro', 'Inter', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",

  // Phông nạp từ file trong template/public/fonts/ (xem src/fonts.ts). Để trống = dùng phông hệ thống.
  // Ví dụ: { family: 'Bebas Neue', file: 'BebasNeue-Regular.ttf', weight: '400' }
  // Lưu ý: tên `family` ở đây phải xuất hiện trong `fontFamily` phía trên mới có tác dụng.
  fontFaces: [] as Array<{ family: string; file: string; weight?: string; style?: string }>,

  // Bảng màu chủ đạo (mặc định: Nền tối ô ly + Thẻ trắng sắc nét + Nhấn Vàng hổ phách)
  colors: {
    bg: '#131418',
    cardBg: '#F8FAFC',
    inkLight: '#F8FAFC',
    mutedLight: '#94A3B8',
    inkDark: '#0F172A',
    mutedDark: '#475569',
    accent: '#F59E0B',        // 1 màu nhấn chính duy nhất
    accentBright: '#FBBF24',  // Màu nhấn phụ đề & câu chốt
    statusRed: '#EF4444',     // Chỉ dùng cho dấu sai (✕) / rủi ro
    statusGreen: '#10B981',   // Chỉ dùng cho dấu đúng (✓) / kết quả tốt
  },

  // Hiệu ứng nền & chuyển cảnh
  canvas: {
    showGraphGrid: true,
    glowColor: 'rgba(245, 158, 11, 0.10)',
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
