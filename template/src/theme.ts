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

/**
 * Bảng màu cho khuôn dựng "stack" (thẻ chồng + phụ đề giữa + linh vật).
 * Chọn qua kịch bản JSON: "theme": "cream" | "light" | "navy". Màu nhấn lấy từ BRAND.
 */
export type StackPalette = {
  bg: string;
  grid: string;
  cardBg: string;
  cardBorder: string;
  ink: string; // chữ chính trên thẻ
  muted: string; // chữ phụ trên thẻ
  accent: string; // số thứ tự, nhãn, viền nhấn
  accentInk: string; // chữ trên nền accent
  emphasis: string; // nhấn mạnh (vàng)
  emphasisInk: string; // chữ trên nền vàng
  captionInk: string; // phụ đề giữa
  captionHl: string; // từ khoá trong phụ đề
  captionHlBg: string; // nền "bút dạ" sau từ khoá (trong suốt nếu không dùng)
  shadow: string;
  secondary: string; // màu phụ: chỉ dùng cho vế so sánh thứ 2
  marker: string; // nền "bút dạ" sau số liệu (không dùng làm màu chữ)
};

export type StackThemeName = 'cream' | 'light' | 'navy';

export const STACK_THEMES: Record<StackThemeName, StackPalette> = {
  // Kem (mặc định khuôn stack từ MẸO ECOM 001 v2): 1 màu nhấn duy nhất là navy.
  // Nền kem #F1EEE7 có lưới ô mờ, chữ đen; navy cho từ khoá phụ đề, số lớn 01..0N, pill nhãn;
  // vàng #ffd040 KHÔNG làm màu chữ (thiếu tương phản trên kem) — chỉ làm nền bút dạ sau số liệu, huy hiệu VS, ngôi sao;
  // #0570d0 chỉ dùng phụ (vế so sánh thứ 2).
  cream: {
    bg: '#F1EEE7',
    grid: 'rgba(20, 20, 20, 0.055)',
    cardBg: '#FFFFFF',
    cardBorder: 'rgba(20, 20, 20, 0.08)',
    ink: '#141414',
    muted: 'rgba(20, 20, 20, 0.62)',
    accent: BRAND.navy,
    accentInk: '#FFFFFF',
    emphasis: BRAND.yellow,
    emphasisInk: '#141414',
    captionInk: '#141414',
    captionHl: BRAND.navy,
    captionHlBg: 'rgba(255, 208, 64, 0.70)',
    shadow: '0 10px 26px rgba(20, 20, 20, 0.10), 0 2px 6px rgba(20, 20, 20, 0.06)',
    secondary: BRAND.blue,
    marker: 'rgba(255, 208, 64, 0.85)',
  },
  // Nền sáng mới: xanh nhạt #d0e2f3, nhấn #0570d0 / #042d84, nhấn mạnh #ffd040.
  light: {
    bg: BRAND.sky,
    grid: 'rgba(4, 45, 132, 0.06)',
    cardBg: '#FFFFFF',
    cardBorder: 'rgba(4, 45, 132, 0.12)',
    ink: BRAND.navy,
    muted: 'rgba(4, 45, 132, 0.72)',
    accent: BRAND.blue,
    accentInk: '#FFFFFF',
    emphasis: BRAND.yellow,
    emphasisInk: BRAND.navy,
    captionInk: BRAND.navy,
    captionHl: BRAND.blue,
    // Vàng trên nền sáng thiếu tương phản nếu làm màu chữ → dùng làm vệt bút dạ phía sau.
    captionHlBg: 'rgba(255, 208, 64, 0.55)',
    shadow: '0 18px 40px rgba(4, 45, 132, 0.16)',
    secondary: BRAND.navy,
    marker: 'rgba(255, 208, 64, 0.55)',
  },
  // Nền xanh đậm (giữ nhận diện cũ).
  navy: {
    bg: BRAND.navy,
    grid: 'rgba(208, 226, 243, 0.07)',
    cardBg: '#FFFFFF',
    cardBorder: 'rgba(208, 226, 243, 0.25)',
    ink: BRAND.navy,
    muted: 'rgba(4, 45, 132, 0.72)',
    accent: BRAND.blue,
    accentInk: '#FFFFFF',
    emphasis: BRAND.yellow,
    emphasisInk: BRAND.navy,
    captionInk: '#FFFFFF',
    captionHl: BRAND.yellow,
    captionHlBg: 'transparent',
    shadow: '0 22px 48px rgba(0, 0, 0, 0.40)',
    secondary: BRAND.navy,
    marker: 'rgba(255, 208, 64, 0.55)',
  },
};

// Âm thanh khuôn "stack": tiếng động CC0 từ wyzowl/sfx-kit (template/public/sfx/, ghi công trong README ở đó).
// Mức nhỏ để nằm dưới giọng đọc.
// Âm lượng = mức under_voiceover_db khuyên dùng của sfx-kit (sounds.json), đổi ra hệ số: 10^(dB/20).
export const STACK_SFX = {
  swipe: { file: 'sfx/swipe-medium-firm.wav', volume: 0.89 },
  pop: { file: 'sfx/pop-medium-in.wav', volume: 0.79 },
  countup: { file: 'sfx/data-countup-medium.wav', volume: 0.79 },
  land: { file: 'sfx/data-number-land.wav', volume: 0.79 },
  ding: { file: 'sfx/tone-ding-mid.wav', volume: 0.71 },
  shimmer: { file: 'sfx/shimmer-short-soft.wav', volume: 0.71 },
} as const;
export type StackSfxName = keyof typeof STACK_SFX;

