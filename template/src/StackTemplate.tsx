/**
 * StackTemplate.tsx — Khuôn dựng "stack" (kịch bản đặt "style": "stack").
 *
 * Bố cục 3 tầng CỐ ĐỊNH trên khung 1080x1920, không cắt cảnh (toạ độ trong stackLogic.ZONES):
 *   TRÊN (~40%) : thẻ xếp chồng — thẻ mới trượt vào, thẻ cũ mờ + thu nhỏ rồi tắt;
 *                 trong 1 cảnh, thẻ con xếp dần xuống dưới theo từng câu.
 *   GIỮA        : phụ đề 1–2 dòng chữ đậm, sáng theo nhịp đọc, tô màu từ khoá.
 *   DƯỚI (~35%) : linh vật đổi tư thế theo từng câu (`pose` trong kịch bản).
 *
 * Layout của từng cảnh (`data`):
 *   compare_count : a / b = {name, tags[], value, decimals?, unit, suffix?, sign?: 'always'|'auto', logo? | icon?: 'trend'|'store'}, source (bắt buộc),
 *                   bAt? (chỉ số câu hiện vế B, mặc định 1), sfxAt?
 *   teaser        : {kicker?, title, slots: [{num, label}], slotsAt? (câu), hideLabels?, note?, noteAt? (câu)}
 *   list_card     : {num, title, tag, desc?, proof: {image? (trong public/), height?, window?, badge?, caption?, focus?, todo?}}
 *                   Chưa có ảnh chụp thật → ô giữ chỗ ghi "TODO ảnh chụp thật" (không vẽ số liệu thay ảnh).
 *   gift          : {kicker?, title, rows: [{k, v}], visible? (số dòng rõ, mặc định 3), button?, buttonAt? (câu)}
 *   cta_type      : {keyword, reward, question, choices[], heart?: {value, pad?, label}, follow?, followNote?,
 *                    questionAt? (câu, mặc định 1), followAt? (câu, mặc định 2)}
 *   cta_comment   : (khuôn cũ) {keyword, reward, question, choices[], series, lead?, trail?}
 */
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Mascot, MascotConfig } from './Mascot';
import {
  CARD_LEFT,
  CARD_W,
  STACK_IN_DELAY,
  ZONES,
  captionFontSize,
  cleanWord,
  countUpValue,
  cursorOn,
  formatViNumber,
  giftRowBlur,
  lineStart,
  litWordCount,
  recedeState,
  typedText,
} from './stackLogic';
import { STACK_SFX, STACK_THEMES, StackPalette, StackSfxName, StackThemeName, THEME } from './theme';
import type { CaptionPhrase, SceneItem } from './VideoTemplate';

export { formatViNumber, litWordCount };

export type StackLayout = 'compare_count' | 'teaser' | 'list_card' | 'gift' | 'cta_type' | 'cta_comment';

export type StackScene = Omit<SceneItem, 'layout' | 'sfx' | 'captions'> & {
  layout: StackLayout;
  sfx?: StackSfxName | 'none';
  pose?: string;
  captions: StackCaption[];
};

// wordTimes = mốc bắt đầu từng chữ của câu (giây, tuyệt đối) do run_batch gắn → phụ đề sáng dần theo nhịp đọc.
export type StackCaption = CaptionPhrase & { pose?: string; wordTimes?: number[] | null; tokenTimes?: number[] | null };

export type StackProps = {
  style: 'stack';
  theme?: StackThemeName;
  audioFile: string;
  hasBgm?: boolean;
  totalDuration: number;
  seriesLabel?: string;
  mascot?: MascotConfig;
  scenes: StackScene[];
};

const H: React.CSSProperties = { fontFamily: THEME.headingFontFamily, fontWeight: THEME.headingFontWeight };
const COUNT_FRAMES = 30; // số đếm chạy trong 1 giây
const SFX_LEAD = 0.18; // tiếng động sớm hơn giọng một chút để không bị lấn

type Ctx = { P: StackPalette; scene: StackScene; frame: number; fps: number; series?: string };
const at = (ctx: Ctx, idx: number | undefined, ratio: number) => Math.round(lineStart(ctx.scene, idx, ratio) * ctx.fps);
const sp = (frame: number, fps: number, damping = 18, stiffness = 150) => spring({ frame, fps, config: { damping, stiffness } });

const cardStyle = (P: StackPalette, extra?: React.CSSProperties): React.CSSProperties => ({
  background: P.cardBg,
  borderRadius: 26,
  border: `2px solid ${P.cardBorder}`,
  boxShadow: P.shadow,
  ...extra,
});

/** Nền "bút dạ" vàng sau số liệu (vàng không dùng làm màu chữ trên nền kem). */
const Marker: React.FC<{ P: StackPalette; children: React.ReactNode; style?: React.CSSProperties }> = ({ P, children, style }) => (
  <span style={{ background: `linear-gradient(transparent 55%, ${P.marker} 55%, ${P.marker} 92%, transparent 92%)`, padding: '0 4px', ...style }}>
    {children}
  </span>
);

const Pill: React.FC<{ P: StackPalette; children: React.ReactNode; outline?: boolean; size?: number; color?: string }> = ({ P, children, outline, size = 24, color }) => (
  <div
    style={{
      display: 'inline-block',
      fontSize: size,
      fontWeight: 800,
      color: outline ? color || P.accent : P.accentInk,
      background: outline ? 'transparent' : color || P.accent,
      border: `2px solid ${color || P.accent}`,
      borderRadius: 999,
      padding: '4px 16px',
      whiteSpace: 'nowrap',
      letterSpacing: 0.3,
    }}
  >
    {children}
  </div>
);

// ---------------------------------------------------------------------------
// compare_count: 2 vế + huy hiệu VS, số tự đếm lên
// ---------------------------------------------------------------------------
const CountCard: React.FC<{ P: StackPalette; side: any; color: string; frame: number; startF: number; cover?: boolean }> = ({ P, side, color, frame, startF, cover }) => {
  // cover: khung 0 (ảnh bìa trên feed) hiện sẵn số cuối; từ khung 1 mới đếm từ 0 (1 khung = 33 ms, không thấy chớp).
  const v = cover && frame === 0 ? Number(side?.value || 0) : countUpValue(Number(side?.value || 0), frame, startF + (cover ? 1 : 0), COUNT_FRAMES);
  const sign = side?.sign === 'always' ? 'always' : 'auto';
  const settled = (cover && frame === 0) || frame >= startF + COUNT_FRAMES + (cover ? 1 : 0);
  return (
    <div style={cardStyle(P, { width: CARD_W, padding: '24px 28px', display: 'flex', alignItems: 'center', gap: 22 })}>
      <div
        style={{
          width: 92, height: 92, borderRadius: 46, background: color, color: '#FFFFFF', display: 'flex',
          alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...H, fontSize: 42, flexShrink: 0,
        }}
      >
        {side?.logo ? (
          <Img src={staticFile(side.logo)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : side?.icon ? (
          <SideIcon icon={side.icon} />
        ) : (
          String(side?.name || '?').slice(0, 1)
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...H, fontSize: 46, color: P.ink, lineHeight: 1.1 }}>{side?.name}</div>
        <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          {(side?.tags || []).map((tg: string, i: number) => (
            <Pill key={i} P={P} outline={i > 0} color={color} size={22}>
              {tg}
            </Pill>
          ))}
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ ...H, fontSize: 92, color, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
          {settled ? <Marker P={P}>{formatViNumber(v, side?.decimals || 0, sign)}</Marker> : formatViNumber(v, side?.decimals || 0, sign)}
          <span style={{ fontSize: 54 }}>{side?.suffix ?? ''}</span>
        </div>
        <div style={{ fontSize: 22, fontWeight: 800, color: P.muted, marginTop: 6 }}>{side?.unit}</div>
      </div>
    </div>
  );
};

/** Biểu tượng vẽ tay trong vòng tròn của thẻ so sánh (khi không dùng logo): 'trend' biểu đồ tăng, 'store' cửa hàng. */
const SideIcon: React.FC<{ icon: string }> = ({ icon }) => (
  <svg viewBox="0 0 100 100" width="62" height="62" fill="none" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
    {icon === 'store' ? (
      <>
        <path d="M14 40 L22 16 H78 L86 40" />
        <path d="M14 40 C14 50 32 50 32 40 C32 50 50 50 50 40 C50 50 68 50 68 40 C68 50 86 50 86 40" />
        <path d="M20 50 V84 H80 V50" />
        <path d="M42 84 V64 H58 V84" />
      </>
    ) : (
      <>
        <path d="M14 82 H86" />
        <path d="M18 66 L40 46 L54 58 L82 28" />
        <path d="M64 28 H82 V46" />
      </>
    )}
  </svg>
);

const CompareCount: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { P, scene, frame, fps } = ctx;
  const d = scene.data || {};
  const aStart = Math.round(scene.start * fps);
  const bStartF = at(ctx, d.bAt ?? 1, 0.4);
  const showB = frame >= bStartF;
  const vs = sp(frame - bStartF, fps, 11, 170);
  const bIn = sp(frame - bStartF - 2, fps, 18, 150);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      <CountCard P={P} side={d.a} color={P.accent} frame={frame} startF={aStart} cover={scene.start <= 0.5} />
      {/* Giữ chỗ thẻ B từ đầu để dòng nguồn không nhảy */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: showB ? bIn : 0, transform: `translateY(${(1 - bIn) * 50}px)` }}>
        <div
          style={{
            ...H, fontSize: 40, width: 86, height: 86, borderRadius: 43, background: P.emphasis, color: P.emphasisInk,
            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '-34px 0', zIndex: 2,
            transform: `scale(${showB ? vs : 0}) rotate(${(1 - vs) * -40}deg)`, boxShadow: P.shadow, border: '3px solid #FFFFFF',
          }}
        >
          VS
        </div>
        <CountCard P={P} side={d.b} color={P.secondary} frame={frame} startF={bStartF + 4} />
      </div>
      {d.source ? <div style={{ fontSize: 22, fontWeight: 700, color: P.muted, alignSelf: 'flex-start', marginTop: 2 }}>Nguồn: {d.source}</div> : null}
    </div>
  );
};

// ---------------------------------------------------------------------------
// teaser: gợi tò mò — các ô 01..0N bật lần lượt (nhãn có thể ẩn bằng "?")
// ---------------------------------------------------------------------------
const Teaser: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { P, frame, fps } = ctx;
  const d = ctx.scene.data || {};
  const slots: Array<{ num: string; label: string }> = d.slots || [];
  const slotsF = at(ctx, d.slotsAt ?? 1, 0.3);
  const noteF = at(ctx, d.noteAt ?? 2, 0.7);
  const note = sp(frame - noteF, fps);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: CARD_W }}>
      <div style={cardStyle(P, { padding: '26px 30px' })}>
        {d.kicker ? <div style={{ fontSize: 24, fontWeight: 800, color: P.muted, letterSpacing: 1 }}>{d.kicker}</div> : null}
        <div style={{ ...H, fontSize: 56, color: P.ink, lineHeight: 1.12, marginTop: 4 }}>{d.title}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 22 }}>
          {slots.map((s, i) => {
            const e = sp(frame - slotsF - i * 5, fps, 13, 180);
            return (
              <div
                key={i}
                style={{
                  display: 'flex', alignItems: 'center', gap: 14, border: `3px solid ${P.accent}`, borderRadius: 18,
                  padding: '12px 16px', opacity: frame >= slotsF + i * 5 ? e : 0.18, transform: `scale(${0.85 + 0.15 * e})`,
                  background: '#FFFFFF',
                }}
              >
                <div style={{ ...H, fontSize: 52, color: P.accent, lineHeight: 1 }}>{s.num}</div>
                <div style={{ fontSize: 30, fontWeight: 800, color: P.ink, lineHeight: 1.15, textWrap: 'balance' }}>{d.hideLabels ? '?' : s.label}</div>
              </div>
            );
          })}
        </div>
      </div>
      {d.note && frame >= noteF ? (
        <div style={{ ...cardStyle(P, { padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 14 }), opacity: note, transform: `translateY(${(1 - note) * 40}px)` }}>
          <Star size={40} />
          <div style={{ fontSize: 30, fontWeight: 800, color: P.ink, lineHeight: 1.25 }}>{d.note}</div>
        </div>
      ) : null}
    </div>
  );
};

const Star: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 100 100" width={size} height={size} style={{ flexShrink: 0 }}>
    <path d="M50 6 L62 36 L95 38 L69 58 L78 92 L50 73 L22 92 L31 58 L5 38 L38 36 Z" fill={THEME.brand.yellow} stroke="#141414" strokeWidth="5" strokeLinejoin="round" />
  </svg>
);

// ---------------------------------------------------------------------------
// list_card: số lớn 01..0N + tiêu đề + pill + khung bằng chứng
// ---------------------------------------------------------------------------
const ProofPanel: React.FC<{ P: StackPalette; proof: any; progress?: number }> = ({ P, proof, progress = 1 }) => {
  if (!proof) return null;
  const h = proof.height || 300;
  return (
    <div style={{ marginTop: 16, width: CARD_W, borderRadius: 20, overflow: 'hidden', background: P.cardBg, border: `3px solid ${P.ink}`, boxShadow: P.shadow }}>
      <div style={{ background: P.ink, color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 18px' }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ width: 13, height: 13, borderRadius: 7, background: i === 0 ? THEME.brand.yellow : 'rgba(255,255,255,0.45)' }} />
        ))}
        <div style={{ ...H, fontSize: 24, marginLeft: 8, letterSpacing: 0.5 }}>{proof.window || 'BẰNG CHỨNG'}</div>
        {proof.badge ? (
          <div style={{ marginLeft: 'auto', fontSize: 19, fontWeight: 800, background: P.emphasis, color: P.emphasisInk, padding: '3px 12px', borderRadius: 8 }}>{proof.badge}</div>
        ) : null}
      </div>
      {proof.image ? (
        <div style={{ overflow: 'hidden', height: h }}>
          {/* Phóng rất nhẹ (1 → 1,04) về phía hàng được đánh dấu trong lúc đọc */}
          <Img
            src={staticFile(proof.image)}
            style={{
              width: '100%', height: h, objectFit: 'cover', objectPosition: 'top', display: 'block',
              transform: `scale(${1 + 0.04 * progress})`, transformOrigin: proof.focus || '50% 70%',
            }}
          />
        </div>
      ) : (
        // Không có ảnh chụp thật: ô giữ chỗ ghi rõ, KHÔNG vẽ số liệu thay ảnh.
        <div
          style={{
            height: Math.min(h, 220), margin: 14, borderRadius: 14, border: `3px dashed ${P.muted}`, display: 'flex',
            flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: P.muted, textAlign: 'center',
          }}
        >
          <div style={{ ...H, fontSize: 40 }}>TODO ảnh chụp thật</div>
          {proof.todo ? <div style={{ fontSize: 24, fontWeight: 700, padding: '0 24px' }}>{proof.todo}</div> : null}
        </div>
      )}
      {proof.caption ? (
        <div style={{ fontSize: 19, fontWeight: 700, color: P.muted, padding: '7px 18px 9px', borderTop: `2px solid ${P.cardBorder}` }}>{proof.caption}</div>
      ) : null}
    </div>
  );
};

const ListCard: React.FC<{ P: StackPalette; d: any; progress?: number }> = ({ P, d, progress = 1 }) => (
  <div style={{ width: CARD_W }}>
    <div style={cardStyle(P, { padding: '22px 28px' })}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
        <div style={{ ...H, fontSize: 110, color: P.accent, lineHeight: 0.9 }}>{d.num}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...H, fontSize: 52, color: P.ink, lineHeight: 1.08 }}>{d.title}</div>
          {d.tag ? (
            <div style={{ marginTop: 10 }}>
              <Pill P={P} size={26}>
                {d.tag}
              </Pill>
            </div>
          ) : null}
        </div>
      </div>
      {d.desc ? <div style={{ fontSize: 28, fontWeight: 700, color: P.muted, marginTop: 14, lineHeight: 1.3 }}>{d.desc}</div> : null}
    </div>
    <ProofPanel P={P} proof={d.proof} progress={progress} />
  </div>
);

const ListBody: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { P, scene, frame, fps } = ctx;
  const local = frame - Math.round(scene.start * fps);
  const durF = Math.max(1, Math.round((scene.end - scene.start) * fps));
  const progress = interpolate(local, [0, durF], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <ListCard P={P} d={scene.data || {}} progress={progress} />;
};

// ---------------------------------------------------------------------------
// gift: "quà" — vài dòng đầu rõ, phần dưới mờ, nút BẢN FULL Ở BÌNH LUẬN
// ---------------------------------------------------------------------------
const Gift: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { P, scene, frame, fps } = ctx;
  const d = scene.data || {};
  const rows: Array<{ k: string; v: string }> = d.rows || [];
  const visible = d.visible ?? 3;
  const local = frame - Math.round(scene.start * fps);
  const btnF = at(ctx, d.buttonAt ?? 0, 0.5);
  const btn = sp(frame - btnF - 8, fps, 11, 170);
  return (
    <div style={{ ...cardStyle(P, { width: CARD_W, overflow: 'hidden', position: 'relative', maxHeight: ZONES.cards.bottom - ZONES.cards.top }) }}>
      <div style={{ background: P.accent, color: '#FFFFFF', padding: '16px 26px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <Star size={38} />
        <div style={{ ...H, fontSize: 40, letterSpacing: 0.5 }}>{d.title}</div>
      </div>
      {d.kicker ? <div style={{ fontSize: 24, fontWeight: 800, color: P.muted, padding: '14px 26px 0' }}>{d.kicker}</div> : null}
      <div style={{ padding: '10px 26px 26px', display: 'flex', flexDirection: 'column', gap: 0 }}>
        {rows.map((r, i) => {
          const e = sp(local - 6 - i * 3, fps, 18, 170);
          const blur = giftRowBlur(i, visible);
          return (
            <div
              key={i}
              style={{
                display: 'flex', alignItems: 'center', gap: 16, padding: '10px 0', borderBottom: `2px solid ${P.cardBorder}`,
                filter: blur ? `blur(${blur}px)` : undefined, opacity: e * (blur ? 0.85 : 1),
              }}
            >
              <div style={{ width: 34, height: 34, borderRadius: 8, border: `3px solid ${P.accent}`, flexShrink: 0 }} />
              <div style={{ flex: 1, fontSize: 30, fontWeight: 800, color: P.ink }}>{r.k}</div>
              <div style={{ ...H, fontSize: 34, color: P.accent, whiteSpace: 'nowrap' }}>{r.v}</div>
            </div>
          );
        })}
      </div>
      {/* lớp mờ dần phía dưới + nút */}
      <div
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, height: 130,
          background: `linear-gradient(rgba(255,255,255,0), rgba(255,255,255,0.9) 70%)`, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 30,
        }}
      >
        <div style={{ ...H, fontSize: 36, background: P.ink, color: '#FFFFFF', padding: '12px 34px', borderRadius: 999, transform: `scale(${frame >= btnF + 8 ? btn : 0})`, boxShadow: P.shadow, letterSpacing: 0.6 }}>
          {d.button || 'BẢN FULL Ở BÌNH LUẬN'}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// cta_type: ô nhập gõ từ khoá + câu hỏi có tim đếm số + pill THEO DÕI
// ---------------------------------------------------------------------------
const CtaType: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { P, scene, frame, fps } = ctx;
  const d = scene.data || {};
  const local = frame - Math.round(scene.start * fps);
  const typed = typedText(String(d.keyword || ''), local, STACK_IN_DELAY + 8, 5);
  const done = typed.length >= Array.from(String(d.keyword || '').normalize('NFC')).length;
  const doneF = STACK_IN_DELAY + 8 + 5 * Array.from(String(d.keyword || '')).length;
  const send = sp(local - doneF, fps, 10, 200);
  const qF = at(ctx, d.questionAt ?? 1, 0.45);
  const q = sp(frame - qF, fps);
  const fF = at(ctx, d.followAt ?? 2, 0.8);
  const fl = sp(frame - fF, fps, 12, 170);
  const heart = d.heart;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: CARD_W }}>
      <div style={cardStyle(P, { padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 16 })}>
        <div style={{ width: 70, height: 70, borderRadius: 35, background: P.accent, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 900, flexShrink: 0 }}>
          BẠN
        </div>
        <div style={{ flex: 1, height: 74, borderRadius: 16, border: `3px solid ${P.ink}`, display: 'flex', alignItems: 'center', padding: '0 20px' }}>
          <span style={{ ...H, fontSize: 46, color: P.ink, letterSpacing: 2 }}>{typed}</span>
          <span style={{ width: 4, height: 46, marginLeft: 4, background: P.accent, opacity: !done || cursorOn(frame) ? 1 : 0 }} />
        </div>
        <div style={{ ...H, fontSize: 30, color: '#FFFFFF', background: P.accent, borderRadius: 14, padding: '14px 22px', transform: `scale(${1 + 0.12 * (done ? Math.max(0, 1 - Math.abs(send - 1) * 4) : 0)})` }}>
          GỬI
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: -4 }}>
        <Pill P={P} outline size={28} color={P.ink}>
          {d.reward}
        </Pill>
      </div>
      {frame >= qF ? (
        <div style={{ ...cardStyle(P, { padding: '24px 28px' }), opacity: q, transform: `translateY(${(1 - q) * 60}px)` }}>
          <div style={{ ...H, fontSize: 46, color: P.ink, textAlign: 'center', lineHeight: 1.15 }}>{d.question}</div>
          <div style={{ display: 'flex', gap: 14, marginTop: 18 }}>
            {(d.choices || []).map((c: string, i: number) => (
              <div key={i} style={{ flex: 1, fontSize: 30, fontWeight: 800, color: P.ink, border: `3px solid ${P.accent}`, borderRadius: 16, padding: '12px 10px', textAlign: 'center' }}>
                {c}
              </div>
            ))}
          </div>
          {heart ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 18 }}>
              <svg viewBox="0 0 100 100" width={56} height={56} style={{ transform: `scale(${0.85 + 0.15 * Math.abs(Math.sin(frame / 6))})` }}>
                <path d="M50 88 L14 52 C0 34 18 10 38 18 C44 20 48 26 50 30 C52 26 56 20 62 18 C82 10 100 34 86 52 Z" fill="#E5484D" />
              </svg>
              <div style={{ ...H, fontSize: 52, color: P.accent, fontVariantNumeric: 'tabular-nums' }}>
                {String(Math.round(countUpValue(Number(heart.value || 0), frame, qF + 6, COUNT_FRAMES, Number(heart.from ?? 0)))).padStart(heart.pad || 0, '0')}
              </div>
              <div style={{ fontSize: 24, fontWeight: 800, color: P.muted, maxWidth: 420, lineHeight: 1.2 }}>{heart.label}</div>
            </div>
          ) : null}
        </div>
      ) : null}
      {frame >= fF ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, opacity: fl, transform: `scale(${0.8 + 0.2 * fl})`, transformOrigin: '0% 50%' }}>
          <div style={{ ...H, fontSize: 38, color: '#FFFFFF', background: P.accent, borderRadius: 999, padding: '8px 28px', letterSpacing: 1 }}>{d.follow || '+ THEO DÕI'}</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: P.ink }}>{d.followNote}</div>
        </div>
      ) : null}
    </div>
  );
};

// ---------------------------------------------------------------------------
// cta_comment (khuôn cũ, giữ để kịch bản cũ còn dựng được)
// ---------------------------------------------------------------------------
const CtaComment: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { P, scene, frame, fps, series } = ctx;
  const d = scene.data || {};
  const l2F = at(ctx, 1, 0.5);
  const l2 = sp(frame - l2F, fps);
  return (
    <div style={{ width: CARD_W, display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={cardStyle(P, { border: `3px solid ${P.accent}`, padding: '28px 30px', display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' })}>
        {d.lead !== '' ? <div style={{ ...H, fontSize: 48, color: P.ink }}>{d.lead ?? 'Bình luận'}</div> : null}
        <div style={{ ...H, fontSize: 52, background: P.emphasis, color: P.emphasisInk, padding: '2px 22px', borderRadius: 14 }}>{d.keyword}</div>
        {d.trail !== '' ? <div style={{ ...H, fontSize: 48, color: P.ink }}>{d.trail ?? 'nhận'}</div> : null}
        <div style={{ fontSize: 34, fontWeight: 800, color: P.accent, width: '100%', lineHeight: 1.25 }}>{d.reward}</div>
      </div>
      {frame >= l2F ? (
        <div style={{ ...cardStyle(P, { padding: '26px 30px' }), opacity: l2, transform: `translateY(${(1 - l2) * 80}px)` }}>
          <div style={{ ...H, fontSize: 44, color: P.ink, textAlign: 'center', lineHeight: 1.2 }}>{d.question}</div>
          <div style={{ display: 'flex', gap: 16, marginTop: 18 }}>
            {(d.choices || []).map((c: string, i: number) => (
              <div key={i} style={{ flex: 1, fontSize: 30, fontWeight: 800, color: P.ink, border: `3px solid ${P.accent}`, borderRadius: 18, padding: '14px 12px', textAlign: 'center' }}>
                {c}
              </div>
            ))}
          </div>
          {d.series || series ? (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
              <div style={{ ...H, fontSize: 30, background: P.ink, color: '#FFFFFF', padding: '6px 22px', borderRadius: 10, letterSpacing: 1 }}>{d.series || series}</div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

const SceneBody: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  switch (ctx.scene.layout) {
    case 'compare_count':
      return <CompareCount ctx={ctx} />;
    case 'teaser':
      return <Teaser ctx={ctx} />;
    case 'list_card':
      return <ListBody ctx={ctx} />;
    case 'gift':
      return <Gift ctx={ctx} />;
    case 'cta_type':
      return <CtaType ctx={ctx} />;
    case 'cta_comment':
      return <CtaComment ctx={ctx} />;
    default:
      return null;
  }
};

// ---------------------------------------------------------------------------
// Phụ đề giữa: 1–2 dòng to, từ khoá màu nhấn, số liệu có nền bút dạ
// ---------------------------------------------------------------------------
const MiddleCaption: React.FC<{ P: StackPalette; cap: StackCaption | null; frame: number; fps: number }> = ({ P, cap, frame, fps }) => {
  if (!cap || cap.hideCaption || !cap.text) return null;
  const local = frame - Math.round(cap.start * fps);
  // Câu mở đầu hiện ngay khung 0 (khung đầu thường thành ảnh bìa).
  const pop = cap.start <= 0.5 ? 1 : sp(local, fps, 16, 200);
  const hl = new Set((cap.hl || []).map(cleanWord));
  const tokens = cap.text.split(' ');
  const fs = captionFontSize(cap.text);
  // Câu móc mở đầu sáng đủ ngay từ khung 0 (ảnh bìa) và giữ nguyên, không tắt rồi sáng lại.
  const lit = cap.start <= 0.5
    ? tokens.length
    : cap.tokenTimes && cap.tokenTimes.length === tokens.length
      ? cap.tokenTimes.filter((t) => frame / fps >= t - 0.03).length
      : litWordCount(tokens.length, cap.wordTimes || undefined, frame / fps);
  return (
    <div
      style={{
        position: 'absolute', top: ZONES.caption.top, height: ZONES.caption.bottom - ZONES.caption.top, left: 50, right: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        // câu mới hiện ngay (không mờ từ 0) để giữa 2 câu không có khung trống phụ đề
        transform: `scale(${0.94 + 0.06 * pop})`, opacity: Math.min(1, 0.6 + pop),
      }}
    >
      <div style={{ textAlign: 'center', textWrap: 'balance', lineHeight: 1.18, maxWidth: 980 }}>
        {tokens.map((word, i, arr) => {
          const isHl = hl.has(cleanWord(word));
          const on = i < lit;
          const isNum = /\d/.test(word);
          return (
            <React.Fragment key={i}>
              <span
                style={{
                  fontSize: fs,
                  fontWeight: 900,
                  color: isHl ? P.captionHl : P.captionInk,
                  background: isHl && isNum && on ? `linear-gradient(transparent 58%, ${P.captionHlBg} 58%, ${P.captionHlBg} 94%, transparent 94%)` : undefined,
                  opacity: on ? 1 : 0.3,
                }}
              >
                {word}
              </span>
              {i < arr.length - 1 ? <span style={{ fontSize: fs }}> </span> : null}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
export const StackTemplate: React.FC<StackProps> = ({ theme = 'cream', audioFile, hasBgm, scenes, seriesLabel, mascot }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const P = STACK_THEMES[theme] || STACK_THEMES.cream;
  const sec = frame / fps;

  let sceneIdx = 0;
  scenes.forEach((sc, i) => {
    if (sec >= sc.start) sceneIdx = i;
  });
  const scene = scenes[sceneIdx];
  const prev = sceneIdx > 0 ? scenes[sceneIdx - 1] : undefined;

  let cap: StackCaption | null = null;
  let lastCapStart = scene ? scene.start : 0;
  for (const sc of scenes) {
    for (const c of sc.captions) {
      // Câu mở đầu (bắt đầu ≤ 0,5 s) hiện ngay từ khung 0 để khung đầu (ảnh bìa) có chữ móc.
      if (sec >= c.start - 0.04 || c.start <= 0.5) {
        lastCapStart = c.start;
        // giữ phụ đề trong khoảng nghỉ giữa 2 câu để chữ không nháy
        if (sec <= c.end + 0.6) cap = c;
      }
    }
  }
  const pose = cap?.pose || scene?.pose || 'idle';
  const poseStart = Math.round(lastCapStart * fps);

  // Ngăn xếp thẻ
  const local = scene ? frame - Math.round(scene.start * fps) : 0;
  const recede = prev ? recedeState(local) : null;
  const opening = !!scene && scene.start <= 0.5;
  const enter = opening ? 1 : sp(local - (prev ? STACK_IN_DELAY : 0), fps, 19, 130);
  const num = parseInt(String(scene?.data?.num || '1'), 10);
  const fromRight = scene?.layout === 'list_card' && num % 2 === 0;
  const enterTransform = fromRight
    ? `translateX(${interpolate(enter, [0, 1], [240, 0])}px)`
    : `translateY(${interpolate(enter, [0, 1], [150, 0])}px) scale(${0.96 + 0.04 * enter})`;

  return (
    <AbsoluteFill style={{ fontFamily: THEME.fontFamily, backgroundColor: P.bg }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(to right, ${P.grid} 1px, transparent 1px), linear-gradient(to bottom, ${P.grid} 1px, transparent 1px)`,
          backgroundSize: '54px 54px',
        }}
      />

      {audioFile ? <Audio src={staticFile(audioFile)} volume={1.0} /> : null}
      {hasBgm ? <Audio src={staticFile('bgm.mp3')} volume={THEME.audio.bgmVolume} /> : null}
      {scenes.map((sc) =>
        sc.sfx && sc.sfx !== 'none' && STACK_SFX[sc.sfx as StackSfxName] ? (
          // data.sfxAt = chỉ số câu để phát tiếng động; mặc định đầu cảnh. Sớm hơn giọng SFX_LEAD giây.
          <Sequence
            key={`sfx-${sc.id}`}
            from={Math.max(0, Math.round(((sc.captions[sc.data?.sfxAt ?? -1]?.start ?? sc.start) - SFX_LEAD) * fps))}
            durationInFrames={Math.round(fps * 2.5)}
          >
            <Audio src={staticFile(STACK_SFX[sc.sfx as StackSfxName].file)} volume={STACK_SFX[sc.sfx as StackSfxName].volume} />
          </Sequence>
        ) : null,
      )}

      {/* TẦNG TRÊN: thẻ cũ mờ + thu nhỏ (vẽ ở trạng thái cuối của nó), thẻ mới trượt vào */}
      {prev && recede ? (
        <div style={{ position: 'absolute', top: ZONES.cards.top, left: CARD_LEFT, opacity: recede.opacity, transform: `translateY(${recede.y}px) scale(${recede.scale})`, transformOrigin: '50% 0%' }}>
          <SceneBody ctx={{ P, scene: prev, frame: Math.round(prev.end * fps) - 1, fps, series: seriesLabel }} />
        </div>
      ) : null}
      {scene ? (
        <div style={{ position: 'absolute', top: ZONES.cards.top, left: CARD_LEFT, opacity: enter, transform: enterTransform, transformOrigin: '50% 0%' }}>
          <SceneBody ctx={{ P, scene, frame, fps, series: seriesLabel }} />
        </div>
      ) : null}

      {/* Nhãn chuỗi vẽ SAU các thẻ (nằm trên cùng) */}
      {seriesLabel ? (
        <div style={{ position: 'absolute', top: ZONES.series.top - 8, left: CARD_LEFT, display: 'flex', alignItems: 'center', gap: 12, zIndex: 5 }}>
          <div style={{ ...H, fontSize: 28, color: '#FFFFFF', background: P.accent, borderRadius: 8, padding: '0 12px', letterSpacing: 1 }}>{seriesLabel}</div>
        </div>
      ) : null}

      {/* TẦNG GIỮA */}
      <MiddleCaption P={P} cap={cap} frame={frame} fps={fps} />

      {/* TẦNG DƯỚI */}
      <div style={{ position: 'absolute', top: ZONES.mascot.top, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
        <Mascot pose={pose} poseStartFrame={poseStart} theme={theme} config={mascot} size={ZONES.mascot.size} />
      </div>
    </AbsoluteFill>
  );
};
