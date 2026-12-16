/**
 * Mascot.tsx — Linh vật tầng dưới của khuôn "stack".
 *
 * CHƯA có hình chính thức: mặc định vẽ hình giữ chỗ bằng SVG (một chiếc túi mua hàng theo màu
 * Học viện Ecom). Khi có bộ ảnh thật, đặt PNG nền trong suốt vào `template/public/mascot/<tư thế>.png`
 * và đặt `"mascot": {"mode": "png"}` trong kịch bản — khuôn sẽ dùng ảnh thay cho SVG.
 *
 * Tư thế (pose): idle · question (?) · surprise (!!) · point (chỉ tay) · magnify (kính lúp)
 *                idea (bóng đèn) · heart (thả tim) · sign (giơ biển)
 */
import React from 'react';
import { Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from './theme';

const BRAND_COLORS = THEME.brand;

export const MASCOT_POSES = ['idle', 'question', 'surprise', 'point', 'magnify', 'idea', 'heart', 'sign'] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];

export type MascotConfig = {
  mode?: 'svg' | 'png';
  dir?: string; // thư mục trong public/, mặc định 'mascot'
  signText?: string; // chữ trên biển ở tư thế 'sign'
};

const isPose = (p: unknown): p is MascotPose => typeof p === 'string' && (MASCOT_POSES as readonly string[]).includes(p);

export const Mascot: React.FC<{
  pose?: string;
  poseStartFrame: number;
  theme: 'light' | 'navy';
  config?: MascotConfig;
  size?: number;
}> = ({ pose, poseStartFrame, theme, config, size = 440 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p: MascotPose = isPose(pose) ? pose : 'idle';
  const bob = Math.sin(frame / 11) * 6;
  const pop = spring({ frame: Math.max(0, frame - poseStartFrame), fps, config: { damping: 12, stiffness: 170 } });
  const scale = 0.9 + 0.1 * pop;

  const wrap: React.CSSProperties = {
    width: size,
    height: size,
    transform: `translateY(${bob}px) scale(${scale})`,
    transformOrigin: '50% 100%',
  };

  if (config?.mode === 'png') {
    return (
      <div style={wrap}>
        <Img src={staticFile(`${config.dir || 'mascot'}/${p}.png`)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      </div>
    );
  }
  return (
    <div style={wrap}>
      <BagSvg pose={p} theme={theme} signText={config?.signText || 'MẸO ECOM'} />
    </div>
  );
};

/** Hình giữ chỗ: túi mua hàng có mặt cười. Tự vẽ, chỉ dùng 4 màu nhận diện + trắng (+ đỏ cho tim). */
const BagSvg: React.FC<{ pose: MascotPose; theme: 'light' | 'navy'; signText: string }> = ({ pose, theme, signText }) => {
  const body = theme === 'light' ? BRAND_COLORS.navy : BRAND_COLORS.blue;
  const handle = theme === 'light' ? BRAND_COLORS.blue : BRAND_COLORS.sky;
  const limb = body;
  const prop = theme === 'light' ? BRAND_COLORS.blue : BRAND_COLORS.yellow;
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
