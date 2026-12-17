/**
 * stackLogic.ts — Phần tính toán thuần (không React, không Remotion) của khuôn "stack".
 * Tách riêng để chạy test bằng `node --test` (xem src/stackLogic.test.ts, `npm test`).
 */

// ---------------------------------------------------------------------------
// Bố cục 3 tầng cố định trên khung 1080x1920 (không cắt cảnh)
// ---------------------------------------------------------------------------
export const FRAME_W = 1080;
export const FRAME_H = 1920;
/** Vùng an toàn: trên 200 px là thanh trạng thái/nhãn nền tảng; dưới 18% là nút/chú thích của TikTok/Reels. */
export const SAFE_TOP = 200;
export const SAFE_BOTTOM = Math.round(FRAME_H * (1 - 0.18)); // 1574

export const ZONES = {
  series: { top: 214 },
  /** TRÊN (~40%): thẻ xếp chồng. */
  cards: { top: 252, bottom: 990 },
  /** GIỮA: phụ đề 1–2 dòng. */
  caption: { top: 994, bottom: 1144 },
  /** DƯỚI (~35% kể cả vùng đáy của nền tảng): linh vật, nằm trọn trên vùng an toàn đáy. */
  mascot: { top: 1144, size: 420 }, // đáy 1564: cách mép vùng an toàn đáy 10 px
} as const;

export const CARD_LEFT = 54;
export const CARD_W = FRAME_W - CARD_LEFT * 2;

/** Các tầng không chồng nhau và nằm trong vùng an toàn — dùng trong test. */
export const zonesAreValid = (): boolean =>
  ZONES.series.top >= SAFE_TOP &&
  ZONES.cards.top > ZONES.series.top &&
  ZONES.cards.bottom <= ZONES.caption.top &&
  ZONES.caption.bottom <= ZONES.mascot.top &&
  ZONES.mascot.top + ZONES.mascot.size <= SAFE_BOTTOM;

// ---------------------------------------------------------------------------
// Số kiểu Việt
// ---------------------------------------------------------------------------
/** Định dạng số kiểu Việt Nam: 1.234,5 · dấu trừ là "−" (U+2212) khi `sign` bật. */
export const formatViNumber = (v: number, decimals = 0, sign: 'auto' | 'always' | 'never' = 'auto'): string => {
  const fixed = Math.abs(v).toFixed(decimals);
  const [int, dec] = fixed.split('.');
  const withSep = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const body = withSep + (dec ? ',' + dec : '');
  const isZero = Number(fixed) === 0;
  if (sign === 'never') return body;
  if (v < 0 && !isZero) return (sign === 'always' ? '−' : '-') + body;
  if (sign === 'always' && !isZero) return '+' + body;
  return body;
};

/** Đường cong đếm số (ease-out bậc 3), 0 → 1. */
export const countProgress = (frame: number, startFrame: number, durFrames: number): number => {
  if (durFrames <= 0) return 1;
  const t = Math.min(1, Math.max(0, (frame - startFrame) / durFrames));
  return 1 - Math.pow(1 - t, 3);
};

/**
 * Giá trị đang đếm: từ `from` tới `to`. Khung cuối luôn đúng bằng `to` (làm tròn theo `decimals`),
 * nên không bao giờ dừng ở số lẻ sai.
 */
export const countUpValue = (to: number, frame: number, startFrame: number, durFrames: number, from = 0): number => {
  const p = countProgress(frame, startFrame, durFrames);
  return p >= 1 ? to : from + (to - from) * p;
};

// ---------------------------------------------------------------------------
// Phụ đề giữa
// ---------------------------------------------------------------------------
/**
 * Số chữ phụ đề đã "sáng" ở thời điểm `sec`. Phụ đề là bản rút gọn của lời đọc nên không ghép 1–1 được;
 * tiến độ = tỉ lệ số chữ ĐÃ ĐỌC (theo mốc chữ). Không có mốc → sáng hết.
 */
export const litWordCount = (tokens: number, wordTimes: number[] | undefined | null, sec: number): number => {
  if (!wordTimes || wordTimes.length === 0) return tokens;
  const spoken = wordTimes.filter((t) => sec >= t - 0.05).length;
  if (spoken >= wordTimes.length) return tokens;
  return Math.min(tokens, Math.ceil((spoken / wordTimes.length) * tokens));
};

/** Cỡ chữ phụ đề để luôn nằm trong 1–2 dòng (rộng ~960 px, chữ đậm 900). */
export const captionFontSize = (text: string): number => {
  const n = Array.from(text || '').length;
  if (n <= 20) return 74;
  if (n <= 32) return 66;
  if (n <= 44) return 58;
  return 50;
};

export const cleanWord = (w: string): string => w.replace(/[.,!?:;()—"“”«»]/g, '').toLowerCase();

// ---------------------------------------------------------------------------
// Ngăn xếp thẻ: thẻ mới trượt vào, thẻ cũ mờ + thu nhỏ rồi tắt
// ---------------------------------------------------------------------------
export const STACK_OUT_FRAMES = 5; // thẻ cũ mờ/thu nhỏ trong 5 khung
export const STACK_IN_DELAY = 5; // thẻ mới vào khi thẻ cũ đã tắt hẳn → không bao giờ có 2 lớp chữ

/** Trạng thái thẻ cũ khi cảnh mới bắt đầu `local` khung: null = đã tắt. */
export const recedeState = (local: number): { opacity: number; scale: number; y: number } | null => {
  if (local >= STACK_OUT_FRAMES) return null;
  const p = Math.min(1, Math.max(0, local / STACK_OUT_FRAMES));
  return { opacity: 1 - p, scale: 1 - 0.1 * p, y: -70 * p };
};

/** Mốc (giây) của câu thứ `idx` trong cảnh; không có câu đó → mốc dự phòng theo tỉ lệ thời lượng cảnh. */
export const lineStart = (
  scene: { start: number; end: number; captions: Array<{ start: number }> },
  idx: number | undefined,
  fallbackRatio: number,
): number => {
  if (idx !== undefined && idx >= 0 && scene.captions[idx]) return scene.captions[idx].start;
  return scene.start + (scene.end - scene.start) * fallbackRatio;
};

// ---------------------------------------------------------------------------
// Kết: ô nhập gõ từ khoá
// ---------------------------------------------------------------------------
/** Chuỗi đã gõ sau `local` khung (gõ từ khung `delay`, mỗi ký tự `perChar` khung). Tách theo ký tự Unicode. */
export const typedText = (keyword: string, local: number, delay = 8, perChar = 4): string => {
  const chars = Array.from((keyword || '').normalize('NFC'));
  if (local < delay) return '';
  const n = Math.min(chars.length, Math.floor((local - delay) / perChar) + 1);
  return chars.slice(0, n).join('');
};

/** Con trỏ nhấp nháy: sáng 15 khung / tắt 15 khung (30 fps). */
export const cursorOn = (frame: number, period = 30): boolean => frame % period < period / 2;

// ---------------------------------------------------------------------------
// Linh vật
// ---------------------------------------------------------------------------
export const MASCOT_POSES = ['idle', 'question', 'surprise', 'point', 'magnify', 'idea', 'heart', 'sign'] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];
export const isPose = (p: unknown): p is MascotPose => typeof p === 'string' && (MASCOT_POSES as readonly string[]).includes(p);

/** Biểu tượng cảm xúc nhỏ cạnh linh vật (vẽ thêm khi ảnh PNG chưa có sẵn). */
export type MascotIcon = 'question' | 'bang' | 'bulb' | 'heart' | 'sparkle' | null;
export const POSE_ICON: Record<MascotPose, MascotIcon> = {
  idle: null,
  question: 'question',
  surprise: 'bang',
  point: 'sparkle',
  magnify: null, // kính lúp đã nằm trong tay
  idea: 'bulb',
  heart: 'heart',
  sign: null, // biển đã nằm trong tay
};

/**
 * Chọn nguồn hình cho 1 tư thế.
 *  - mode 'png' và có file `<dir>/<pose>.png` trong public/ → 'png'
 *  - mode 'png' mà thiếu file tư thế đó → 'svg' (hình giữ chỗ), để bộ PNG đang vẽ dở vẫn dựng được
 *  - mặc định → 'svg'
 */
export const resolveMascotSource = (
  pose: string | undefined,
  mode: 'svg' | 'png' | undefined,
  available: ReadonlySet<string>,
  dir = 'mascot',
): { pose: MascotPose; source: 'svg' | 'png'; file?: string } => {
  const p: MascotPose = isPose(pose) ? pose : 'idle';
  if (mode === 'png') {
    const file = `${dir}/${p}.png`;
    if (available.has(file)) return { pose: p, source: 'png', file };
  }
  return { pose: p, source: 'svg' };
};

/** Có vẽ biểu tượng cảm xúc phụ không: SVG giữ chỗ tự vẽ đạo cụ; PNG thì vẽ thêm trừ khi `icons: false`. */
export const mascotIconFor = (pose: MascotPose, source: 'svg' | 'png', icons: boolean | undefined): MascotIcon =>
  source === 'png' && icons !== false ? POSE_ICON[pose] : null;

// ---------------------------------------------------------------------------
// Thẻ quà: dòng nào rõ, dòng nào mờ
// ---------------------------------------------------------------------------
export const giftRowBlur = (rowIdx: number, visible: number): number => (rowIdx < visible ? 0 : Math.min(5, 3 + (rowIdx - visible) * 0.5));

// ---------------------------------------------------------------------------
// Chữ trên biển của tư thế 'sign' (ảnh PNG có biển trống)
// ---------------------------------------------------------------------------
/** Vùng biển trống mặc định trong ảnh linh vật (tỉ lệ 0..1 theo khung ảnh): [x, y, rộng, cao]. Đo trên bộ Cú giáo sư 1024×1024. */
export const DEFAULT_SIGN_BOX: [number, number, number, number] = [0.33, 0.59, 0.34, 0.205];

/**
 * Cỡ chữ cho từng dòng chữ trên biển (px), vừa khung rộng `boxW` × cao `boxH`.
 * Dòng ngắn nhất (từ khoá) được to nhất; chữ Oswald đậm rộng trung bình ~0,5 cỡ chữ, giãn dòng 1,05.
 */
export const signFontSizes = (lines: string[], boxW: number, boxH: number): number[] => {
  const ls = lines.filter((l) => l.length > 0);
  if (!ls.length) return [];
  const byWidth = ls.map((l) => boxW / (Math.max(1, Array.from(l).length) * 0.5));
  const total = byWidth.reduce((a, b) => a + b, 0) * 1.05;
  const k = total > boxH ? boxH / total : 1;
  return byWidth.map((f) => Math.floor(f * k));
};
