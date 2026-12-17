/**
 * Mascot.tsx — Linh vật tầng dưới của khuôn "stack".
 *
 * Hai chế độ (kịch bản: "mascot": {"mode": "svg" | "png", "dir"?, "icons"?, "signText"?}):
 *  - "svg" (mặc định): hình giữ chỗ tự vẽ (túi mua hàng theo màu Học viện Ecom).
 *  - "png": đọc `public/<dir>/<tư thế>.png` (mặc định dir = "mascot", xem public/mascot/README.md).
 *    Tư thế nào CHƯA có file thì tự về hình giữ chỗ SVG (bộ PNG vẽ dở vẫn dựng được).
 *    Ảnh PNG được vẽ thêm biểu tượng cảm xúc nhỏ (?, !!, bóng đèn, tim, lấp lánh) cạnh đầu;
 *    nếu bộ PNG đã vẽ sẵn biểu tượng thì đặt "icons": false.
 *
 * Tư thế (pose): idle · question · surprise · point · magnify · idea · heart · sign
 */
import React from 'react';
import { Img, getStaticFiles, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { DEFAULT_SIGN_BOX, MASCOT_POSES, MascotIcon, MascotPose, mascotIconFor, resolveMascotSource, signFontSizes } from './stackLogic';
import { StackThemeName, THEME } from './theme';

const BRAND_COLORS = THEME.brand;
export { MASCOT_POSES };
export type { MascotPose };

export type MascotConfig = {
  mode?: 'svg' | 'png';
  dir?: string; // thư mục trong public/, mặc định 'mascot'
  signText?: string; // chữ trên biển ở tư thế 'sign' ('\n' để xuống dòng); PNG: ghi lên biển trống trong ảnh
  signBox?: [number, number, number, number]; // vùng biển trống trong ảnh PNG, tỉ lệ 0..1 [x, y, rộng, cao]
  icons?: boolean; // vẽ thêm biểu tượng cảm xúc cạnh ảnh PNG (mặc định có; bộ PNG đã vẽ sẵn thì đặt false)
};

let staticCache: Set<string> | null = null;
const staticNames = (): Set<string> => {
  if (!staticCache) {
    try {
      staticCache = new Set(getStaticFiles().map((f) => f.name));
    } catch {
      staticCache = new Set();
    }
  }
  return staticCache;
};

export const Mascot: React.FC<{
  pose?: string;
  poseStartFrame: number;
  theme: StackThemeName;
  config?: MascotConfig;
  size?: number;
}> = ({ pose, poseStartFrame, theme, config, size = 440 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const src = resolveMascotSource(pose, config?.mode, config?.mode === 'png' ? staticNames() : new Set(), config?.dir || 'mascot');
  const p = src.pose;
  const bob = Math.sin(frame / 11) * 6;
  const local = Math.max(0, frame - poseStartFrame);
  const pop = spring({ frame: local, fps, config: { damping: 12, stiffness: 170 } });
  const scale = 0.9 + 0.1 * pop;
  const icon = mascotIconFor(p, src.source, config?.icons);

  const wrap: React.CSSProperties = {
    position: 'relative',
    width: size,
    height: size,
    transform: `translateY(${bob}px) scale(${scale})`,
    transformOrigin: '50% 100%',
  };

  return (
    <div style={wrap}>
      {src.source === 'png' && src.file ? (
        <>
          <Img src={staticFile(src.file)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          {p === 'sign' && config?.signText ? <SignText text={config.signText} box={config.signBox || DEFAULT_SIGN_BOX} size={size} /> : null}
        </>
      ) : (
        <BagSvg pose={p} theme={theme} signText={config?.signText || 'MẸO ECOM'} />
      )}
      {icon ? <EmotionIcon icon={icon} size={size} local={local} fps={fps} /> : null}
    </div>
  );
};

/** Chữ ghi lên biển trống của ảnh PNG (tư thế 'sign'): dòng cuối là từ khoá, to nhất, màu navy. */
const SignText: React.FC<{ text: string; box: [number, number, number, number]; size: number }> = ({ text, box, size }) => {
  const [x, y, w, h] = box.map((v) => v * size);
  const lines = text.split('\n');
  const fs = signFontSizes(lines, w, h);
  return (
    <div
      style={{
        position: 'absolute', left: x, top: y, width: w, height: h, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', fontFamily: THEME.headingFontFamily, fontWeight: THEME.headingFontWeight,
        color: BRAND_COLORS.navy, lineHeight: 1.05, textAlign: 'center',
      }}
    >
      {lines.map((l, i) => (
        <div key={i} style={{ fontSize: fs[i], whiteSpace: 'nowrap' }}>
          {l}
        </div>
      ))}
    </div>
  );
};

/** Biểu tượng cảm xúc nhỏ ở góc trên phải linh vật. Nét đen mảnh + 1 màu nhấn (navy / vàng / đỏ tim). */
const EmotionIcon: React.FC<{ icon: Exclude<MascotIcon, null>; size: number; local: number; fps: number }> = ({ icon, size, local, fps }) => {
  const s = spring({ frame: local - 3, fps, config: { damping: 10, stiffness: 190 } });
  const box = size * 0.26;
  const ink = '#141414';
  return (
    <svg
      viewBox="0 0 100 100"
      width={box}
      height={box}
      style={{ position: 'absolute', top: size * 0.02, right: size * 0.04, transform: `scale(${s})`, transformOrigin: '20% 80%' }}
    >
      {icon === 'question' ? (
        <text x="50" y="82" textAnchor="middle" fontSize="88" fontWeight="700" fill={BRAND_COLORS.navy} fontFamily="Oswald, sans-serif">?</text>
      ) : null}
      {icon === 'bang' ? (
        <text x="50" y="82" textAnchor="middle" fontSize="80" fontWeight="700" fill={BRAND_COLORS.navy} fontFamily="Oswald, sans-serif">!!</text>
      ) : null}
      {icon === 'bulb' ? (
        <>
          <circle cx="50" cy="44" r="24" fill={BRAND_COLORS.yellow} stroke={ink} strokeWidth="4" />
          <rect x="40" y="68" width="20" height="12" rx="3" fill={ink} />
          <path d="M14 30 L6 24 M86 30 L94 24 M50 10 L50 2" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        </>
      ) : null}
      {icon === 'heart' ? (
        <path d="M50 86 L16 52 C2 36 18 12 38 20 C44 22 48 28 50 32 C52 28 56 22 62 20 C82 12 98 36 84 52 Z" fill="#E5484D" />
      ) : null}
      {icon === 'sparkle' ? (
        <>
          <path d="M40 18 L46 40 L68 46 L46 52 L40 74 L34 52 L12 46 L34 40 Z" fill={BRAND_COLORS.yellow} stroke={ink} strokeWidth="3" strokeLinejoin="round" />
          <path d="M78 12 L80 22 L90 24 L80 26 L78 36 L76 26 L66 24 L76 22 Z" fill={ink} />
        </>
      ) : null}
    </svg>
  );
};

/** Hình giữ chỗ: túi mua hàng có mặt cười. Tự vẽ, chỉ dùng 4 màu nhận diện + trắng (+ đỏ cho tim). */
const BagSvg: React.FC<{ pose: MascotPose; theme: StackThemeName; signText: string }> = ({ pose, theme, signText }) => {
  const onLight = theme !== 'navy';
  const body = onLight ? BRAND_COLORS.navy : BRAND_COLORS.blue;
  const handle = onLight ? BRAND_COLORS.blue : BRAND_COLORS.sky;
  const limb = body;
  const prop = onLight ? BRAND_COLORS.navy : BRAND_COLORS.yellow;
  const W = 14;

  // Tay: [vai, khuỷu/bàn tay]
  const arms: Record<MascotPose, [string, string]> = {
    idle: ['M108 270 L72 336', 'M292 270 L328 336'],
    question: ['M108 270 L72 336', 'M292 268 L318 232 L262 214'],
    surprise: ['M108 262 L60 196', 'M292 262 L340 196'],
    point: ['M108 270 L72 336', 'M292 262 L372 196'],
    magnify: ['M108 270 L72 336', 'M292 266 L338 246'],
    idea: ['M108 270 L72 336', 'M292 262 L344 214'],
    heart: ['M108 268 L76 228', 'M292 268 L324 228'],
    sign: ['M108 280 L130 330', 'M292 280 L270 330'],
  };
  const [la, ra] = arms[pose];

  return (
    <svg viewBox="0 0 400 440" width="100%" height="100%">
      {/* bóng đổ */}
      <ellipse cx="200" cy="424" rx="120" ry="12" fill="rgba(4,45,132,0.15)" />
      {/* chân */}
      <rect x="150" y="372" width="26" height="44" rx="10" fill={limb} />
      <rect x="224" y="372" width="26" height="44" rx="10" fill={limb} />
      {/* quai túi */}
      <path d="M152 150 C152 72 248 72 248 150" stroke={handle} strokeWidth="18" fill="none" strokeLinecap="round" />
      {/* thân túi */}
      <rect x="100" y="140" width="200" height="240" rx="30" fill={body} />
      <rect x="100" y="140" width="200" height="34" rx="14" fill="rgba(255,255,255,0.10)" />
      {/* mặt */}
      {pose === 'surprise' ? (
        <>
          <circle cx="165" cy="238" r="24" fill="#FFFFFF" />
          <circle cx="235" cy="238" r="24" fill="#FFFFFF" />
          <circle cx="165" cy="238" r="9" fill={BRAND_COLORS.navy} />
          <circle cx="235" cy="238" r="9" fill={BRAND_COLORS.navy} />
          <ellipse cx="200" cy="302" rx="16" ry="20" fill="#FFFFFF" />
        </>
      ) : (
        <>
          <circle cx="165" cy="238" r="22" fill="#FFFFFF" />
          <circle cx="235" cy="238" r="22" fill="#FFFFFF" />
          <circle cx={pose === 'point' ? 172 : 165} cy={pose === 'question' ? 230 : 240} r="10" fill={BRAND_COLORS.navy} />
          <circle cx={pose === 'point' ? 242 : 235} cy={pose === 'question' ? 230 : 240} r="10" fill={BRAND_COLORS.navy} />
          <path
            d={pose === 'question' ? 'M178 300 L222 300' : 'M172 292 Q200 320 228 292'}
            stroke="#FFFFFF"
            strokeWidth="9"
            fill="none"
            strokeLinecap="round"
          />
        </>
      )}
      <circle cx="140" cy="282" r="12" fill={BRAND_COLORS.yellow} opacity="0.9" />
      <circle cx="260" cy="282" r="12" fill={BRAND_COLORS.yellow} opacity="0.9" />
      {/* tay */}
      <path d={la} stroke={limb} strokeWidth={W * 1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d={ra} stroke={limb} strokeWidth={W * 1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />

      {/* đạo cụ theo tư thế */}
      {pose === 'question' ? (
        <text x="318" y="120" fontSize="110" fontWeight="700" fill={prop} fontFamily="Oswald, sans-serif">?</text>
      ) : null}
      {pose === 'surprise' ? (
        <text x="300" y="116" fontSize="100" fontWeight="700" fill={prop} fontFamily="Oswald, sans-serif">!!</text>
      ) : null}
      {pose === 'point' ? <circle cx="376" cy="192" r="14" fill={limb} /> : null}
      {pose === 'magnify' ? (
        <>
          <line x1="338" y1="246" x2="356" y2="222" stroke={BRAND_COLORS.navy} strokeWidth="12" strokeLinecap="round" />
          <circle cx="368" cy="196" r="32" fill="rgba(208,226,243,0.65)" stroke={prop} strokeWidth="10" />
        </>
      ) : null}
      {pose === 'idea' ? (
        <>
          <circle cx="200" cy="44" r="30" fill={BRAND_COLORS.yellow} stroke={BRAND_COLORS.navy} strokeWidth="5" />
          <rect x="188" y="72" width="24" height="16" rx="4" fill={BRAND_COLORS.navy} />
          <path d="M150 26 L136 16 M250 26 L264 16 M200 0 L200 -10" stroke={BRAND_COLORS.yellow} strokeWidth="6" strokeLinecap="round" />
        </>
      ) : null}
      {pose === 'heart' ? (
        <path
          d="M200 112 C170 84 140 112 160 136 L200 170 L240 136 C260 112 230 84 200 112 Z"
          transform="translate(120 -70) scale(0.8)"
          fill="#E5484D"
        />
      ) : null}
      {pose === 'sign' ? (
        <>
          <rect x="96" y="300" width="208" height="86" rx="14" fill="#FFFFFF" stroke={prop} strokeWidth="6" />
          <text
            x="200"
            y="356"
            textAnchor="middle"
            fontSize="34"
            fontWeight="700"
            fill={BRAND_COLORS.navy}
            fontFamily="Oswald, sans-serif"
          >
            {signText}
          </text>
        </>
      ) : null}
    </svg>
  );
};
