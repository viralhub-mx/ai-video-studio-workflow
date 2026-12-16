/**
 * StackTemplate.tsx — Khuôn dựng "stack" (kịch bản đặt "style": "stack").
 *
 * Bố cục 3 tầng cố định trên khung 1080x1920:
 *   TRÊN  : thẻ thông tin (so sánh số đếm A vs B · thẻ đánh số 01..05 có ảnh bằng chứng · thẻ kết)
 *           thẻ mới ĐẨY thẻ cũ lên rồi thay chỗ, không cắt cảnh.
 *   GIỮA  : 1 dòng phụ đề to, tô màu từ khoá.
 *   DƯỚI  : linh vật đổi tư thế theo từng câu (`pose` trong kịch bản).
 *
 * Layout của từng cảnh:
 *   compare_count : data.a / data.b = {name, tags[], value, decimals?, unit, logo?}, data.source (bắt buộc có nguồn)
 *   list_card     : data = {num, title, tag, desc, proof: {image? (trong public/), height?, window?, lines?[], badge?, caption? (nguồn + ngày chụp)}}
 *   cta_comment   : data = {keyword, reward, question, choices[], series, lead?='Bình luận', trail?='nhận'}
 *                   (lead/trail = '' để ẩn; vd. lead 'Nhận ở', keyword 'BÌNH LUẬN GHIM', trail '')
 */
import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { Mascot, MascotConfig } from './Mascot';
import { STACK_SFX, STACK_THEMES, StackPalette, StackSfxName, THEME } from './theme';
import type { CaptionPhrase, SceneItem } from './VideoTemplate';

export type StackScene = Omit<SceneItem, 'layout' | 'sfx' | 'captions'> & {
  layout: 'compare_count' | 'list_card' | 'cta_comment';
  sfx?: StackSfxName | 'none';
  pose?: string;
  captions: StackCaption[];
};

// wordTimes = mốc bắt đầu từng chữ của câu (giây, tuyệt đối) do run_batch gắn → phụ đề sáng dần theo nhịp đọc.
export type StackCaption = CaptionPhrase & { pose?: string; wordTimes?: number[]; tokenTimes?: number[] };

export type StackProps = {
  style: 'stack';
  theme?: 'light' | 'navy';
  audioFile: string;
  hasBgm?: boolean;
  totalDuration: number;
  seriesLabel?: string;
  mascot?: MascotConfig;
  scenes: StackScene[];
};

const H: React.CSSProperties = { fontFamily: THEME.headingFontFamily, fontWeight: THEME.headingFontWeight };
const CARD_LEFT = 54;
const CARD_W = 1080 - CARD_LEFT * 2;
const TOP_Y = 250; // dưới vùng UI phía trên của TikTok/Reels
const CAPTION_Y = 1150;
// Linh vật nằm trọn trên vùng an toàn đáy 18% (1920 - 346 = 1574px): 1260 + 300 = 1560.
const MASCOT_Y = 1260;
const MASCOT_SIZE = 300;

/** Định dạng số kiểu Việt Nam: 1.234,5 */
export const formatViNumber = (v: number, decimals = 0): string => {
  const fixed = Math.abs(v).toFixed(decimals);
  const [int, dec] = fixed.split('.');
  const withSep = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (v < 0 ? '-' : '') + withSep + (dec ? ',' + dec : '');
};

// ---------------------------------------------------------------------------
// Thẻ so sánh số đếm A vs B
// ---------------------------------------------------------------------------
const CountCard: React.FC<{ P: StackPalette; side: any; localFrame: number; fps: number; dim?: boolean; instant?: boolean; noSlide?: boolean; settled?: boolean }> = ({
  P,
  side,
  localFrame,
  fps,
  dim,
  instant,
  noSlide,
  settled,
}) => {
  // instant: thẻ mở đầu hiện rõ ngay khung 0 (khung đầu thường thành ảnh bìa trên feed).
  const enter = instant ? 1 : spring({ frame: localFrame, fps, config: { damping: 18, stiffness: 140 } });
  const t = interpolate(localFrame, [4, 4 + Math.round(fps * 1.1)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // settled: hiện sẵn số cuối (thẻ mở đầu — khung 0 là ảnh bìa, không để "0,00").
  const eased = settled ? 1 : 1 - Math.pow(1 - t, 3);
  const value = Number(side?.value || 0) * eased;
  return (
    <div
      style={{
        width: CARD_W,
        background: P.cardBg,
        borderRadius: 28,
        border: `2px solid ${P.cardBorder}`,
        boxShadow: P.shadow,
        padding: '26px 30px',
        display: 'flex',
        alignItems: 'center',
        gap: 22,
        opacity: enter * (dim ? 0.55 : 1),
        // noSlide: chỉ hiện dần tại chỗ (thẻ B trượt lên sẽ đè dòng nguồn bên dưới)
        transform: noSlide ? undefined : `translateY(${interpolate(enter, [0, 1], [60, 0])}px)`,
      }}
    >
      <div
        style={{
          width: 96,
          height: 96,
          borderRadius: 48,
          background: P.accent,
          color: P.accentInk,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          ...H,
          fontSize: 44,
          flexShrink: 0,
        }}
      >
        {side?.logo ? (
          <Img src={staticFile(side.logo)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          String(side?.name || '?').slice(0, 1)
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...H, fontSize: 46, color: P.ink, lineHeight: 1.1 }}>{side?.name}</div>
        <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          {(side?.tags || []).map((tg: string, i: number) => (
            <div
              key={i}
              style={{
                fontSize: 22,
                fontWeight: 800,
                color: i === 0 ? P.accentInk : P.ink,
                background: i === 0 ? P.accent : 'transparent',
                border: `2px solid ${P.accent}`,
                borderRadius: 999,
                padding: '4px 14px',
              }}
            >
              {tg}
            </div>
          ))}
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ ...H, fontSize: 92, color: P.accent, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
          {formatViNumber(value, side?.decimals || 0)}
        </div>
        <div style={{ fontSize: 22, fontWeight: 800, color: P.muted, marginTop: 6 }}>{side?.unit}</div>
      </div>
    </div>
  );
};

const CompareCount: React.FC<{ P: StackPalette; scene: StackScene; frame: number; fps: number }> = ({ P, scene, frame, fps }) => {
  const d = scene.data || {};
  const sceneStartF = Math.round(scene.start * fps);
  // Thẻ B hiện ở câu thứ 2 của cảnh (nếu có), không thì sau 40% thời lượng cảnh.
  const bStartSec = scene.captions[1]?.start ?? scene.start + (scene.end - scene.start) * 0.4;
  const bStartF = Math.round(bStartSec * fps);
  const showB = frame >= bStartF;
  const vs = spring({ frame: frame - bStartF, fps, config: { damping: 12, stiffness: 160 } });
  const opening = scene.start <= 0.5;
  // Nhãn xem trước các mục sắp nói (data.preview), hiện từ câu data.previewAt (mặc định câu cuối của cảnh).
  const pvIdx = d.previewAt ?? scene.captions.length - 1;
  const pvStartF = Math.round((scene.captions[pvIdx]?.start ?? scene.end) * fps);
  return (
    <div style={{ position: 'absolute', top: TOP_Y, left: CARD_LEFT, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      <CountCard P={P} side={d.a} localFrame={opening ? frame : frame - sceneStartF} fps={fps} instant={opening} settled={opening} />
      {/* Giữ chỗ thẻ B ngay từ đầu để dòng nguồn không nhảy khi B hiện */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: showB ? 1 : 0 }}>
        <>
          <div
            style={{
              ...H,
              fontSize: 40,
              width: 84,
              height: 84,
              borderRadius: 42,
              background: P.emphasis,
              color: P.emphasisInk,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '-34px 0',
              zIndex: 2,
              transform: `scale(${vs})`,
              boxShadow: P.shadow,
            }}
          >
            VS
          </div>
          <CountCard P={P} side={d.b} localFrame={showB ? frame - bStartF : 0} fps={fps} noSlide />
        </>
      </div>
      {d.source ? (
        <div style={{ fontSize: 22, fontWeight: 700, color: P.muted, alignSelf: 'flex-start', marginTop: 4 }}>
          Nguồn: {d.source}
        </div>
      ) : null}
      {Array.isArray(d.preview) && frame >= pvStartF ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, width: CARD_W, marginTop: 22 }}>
          {d.preview.map((t: string, i: number) => {
            const e = spring({ frame: frame - pvStartF - i * 4, fps, config: { damping: 16, stiffness: 170 } });
            return (
              <div
                key={i}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, background: P.cardBg, border: `2px solid ${P.accent}`,
                  borderRadius: 999, padding: '8px 22px 8px 8px', opacity: e, transform: `scale(${0.8 + 0.2 * e})`, boxShadow: P.shadow,
                }}
              >
                <div style={{ ...H, fontSize: 28, background: P.accent, color: P.accentInk, borderRadius: 999, padding: '2px 14px' }}>
                  {String(i + 1).padStart(2, '0')}
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, color: P.ink, whiteSpace: 'nowrap' }}>{t}</div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Thẻ đánh số 01..05
// ---------------------------------------------------------------------------
const ProofPanel: React.FC<{ P: StackPalette; proof: any; progress?: number }> = ({ P, proof, progress = 1 }) => {
  if (!proof) return null;
  return (
    <div
      style={{
        marginTop: 18,
        width: CARD_W,
        borderRadius: 22,
        overflow: 'hidden',
        background: P.cardBg,
        border: `3px solid ${P.ink}`,
        boxShadow: P.shadow,
      }}
    >
      <div style={{ background: P.ink, color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 18px' }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ width: 14, height: 14, borderRadius: 7, background: i === 0 ? THEME.brand.yellow : THEME.brand.sky }} />
        ))}
        <div style={{ ...H, fontSize: 26, marginLeft: 8, letterSpacing: 0.5 }}>{proof.window || 'BẰNG CHỨNG'}</div>
        {proof.badge ? (
          <div style={{ marginLeft: 'auto', fontSize: 20, fontWeight: 800, background: P.emphasis, color: P.emphasisInk, padding: '3px 12px', borderRadius: 8 }}>
            {proof.badge}
          </div>
        ) : null}
      </div>
      {proof.image ? (
        <div style={{ overflow: 'hidden', height: proof.height || 420 }}>
          {/* Phóng rất nhẹ (Ken Burns 1 → 1,04) về phía hàng được đánh dấu trong lúc đọc */}
          <Img
            src={staticFile(proof.image)}
            style={{
              width: '100%', height: proof.height || 420, objectFit: 'cover', objectPosition: 'top', display: 'block',
              transform: `scale(${1 + 0.04 * progress})`, transformOrigin: proof.focus || '50% 70%',
            }}
          />
        </div>
      ) : (
        <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(proof.lines || ['TODO: ảnh chụp màn hình thật (Khâu 3)']).map((ln: string, i: number) => (
            <div key={i} style={{ fontSize: 30, fontWeight: 700, color: P.ink, background: 'rgba(4,45,132,0.06)', borderRadius: 12, padding: '12px 16px' }}>
              {ln}
            </div>
          ))}
        </div>
      )}
      {proof.caption ? (
        <div style={{ fontSize: 20, fontWeight: 700, color: P.muted, padding: '8px 18px 10px', borderTop: `2px solid ${P.cardBorder}` }}>
          {proof.caption}
        </div>
      ) : null}
    </div>
  );
};

const ListCard: React.FC<{ P: StackPalette; d: any; progress?: number }> = ({ P, d, progress = 1 }) => (
  <div style={{ width: CARD_W }}>
    <div
      style={{
        background: P.cardBg,
        borderRadius: 28,
        border: `2px solid ${P.cardBorder}`,
        boxShadow: P.shadow,
        padding: '26px 30px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div style={{ ...H, fontSize: 96, color: P.accent, lineHeight: 0.95 }}>{d.num}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...H, fontSize: 52, color: P.ink, lineHeight: 1.1 }}>{d.title}</div>
          {d.tag ? (
            <div
              style={{
                display: 'inline-block',
                marginTop: 8,
                fontSize: 22,
                fontWeight: 800,
                background: P.accent,
                color: P.accentInk,
                borderRadius: 999,
                padding: '4px 16px',
              }}
            >
              {d.tag}
            </div>
          ) : null}
        </div>
      </div>
      {d.desc ? <div style={{ fontSize: 32, fontWeight: 700, color: P.muted, marginTop: 16, lineHeight: 1.3 }}>{d.desc}</div> : null}
    </div>
    <ProofPanel P={P} proof={d.proof} progress={progress} />
  </div>
);

const ListStack: React.FC<{ P: StackPalette; scene: StackScene; prev?: StackScene; frame: number; fps: number }> = ({
  P,
  scene,
  prev,
  frame,
  fps,
}) => {
  const local = frame - Math.round(scene.start * fps);
  // Thẻ cũ tắt hẳn trong 6 khung, thẻ mới vào trễ 5 khung → không còn 2 lớp chữ chồng nhau.
  const pushOut = interpolate(local, [0, 6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fromList = !!prev && prev.layout === 'list_card';
  // Sau thẻ cũ: vào trễ 5 khung. Sau cảnh khác (thẻ so sánh biến mất ngay): vào sớm 4 khung để không chớp màn trống.
  const enter = spring({ frame: local + (fromList ? -5 : 4), fps, config: { damping: 20, stiffness: 120 } });
  // Thẻ chẵn vào từ bên phải, thẻ lẻ từ dưới lên (đổi nhịp chuyển động).
  const fromRight = parseInt(String(scene.data?.num || '1'), 10) % 2 === 0;
  const durF = Math.max(1, Math.round((scene.end - scene.start) * fps));
  const progress = interpolate(local, [0, durF], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <>
      {prev && prev.layout === 'list_card' && pushOut < 1 ? (
        <div
          style={{
            position: 'absolute',
            top: TOP_Y,
            left: CARD_LEFT,
            opacity: 1 - pushOut,
            transform: `translateY(${-60 * pushOut}px) scale(${1 - 0.06 * pushOut})`,
            transformOrigin: '50% 0%',
          }}
        >
          <ListCard P={P} d={prev.data} />
        </div>
      ) : null}
      <div
        style={{
          position: 'absolute',
          top: TOP_Y,
          left: CARD_LEFT,
          opacity: enter,
          transform: fromRight
            ? `translateX(${interpolate(enter, [0, 1], [220, 0])}px)`
            : `translateY(${interpolate(enter, [0, 1], [180, 0])}px)`,
        }}
      >
        <ListCard P={P} d={scene.data} progress={progress} />
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// Kết 2 lớp: mời nhận tài liệu + câu hỏi chọn chủ đề tập sau
// ---------------------------------------------------------------------------
const CtaComment: React.FC<{ P: StackPalette; scene: StackScene; frame: number; fps: number; series?: string }> = ({
  P,
  scene,
  frame,
  fps,
  series,
}) => {
  const d = scene.data || {};
  const local = frame - Math.round(scene.start * fps);
  // vào trễ 5 khung: chờ thẻ cũ mờ hẳn (không chồng 2 lớp chữ)
  const l1 = spring({ frame: local - 5, fps, config: { damping: 18, stiffness: 140 } });
  const l2StartSec = scene.captions[1]?.start ?? scene.start + (scene.end - scene.start) * 0.5;
  const l2 = spring({ frame: frame - Math.round(l2StartSec * fps), fps, config: { damping: 18, stiffness: 140 } });
  return (
    <div style={{ position: 'absolute', top: TOP_Y, left: CARD_LEFT, width: CARD_W, display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div
        style={{
          background: P.cardBg,
          borderRadius: 28,
          border: `3px solid ${P.accent}`,
          boxShadow: P.shadow,
          padding: '28px 30px',
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          flexWrap: 'wrap',
          opacity: l1,
          transform: `translateY(${interpolate(l1, [0, 1], [80, 0])}px)`,
        }}
      >
        {d.lead !== '' ? <div style={{ ...H, fontSize: 48, color: P.ink }}>{d.lead ?? 'Bình luận'}</div> : null}
        <div style={{ ...H, fontSize: 52, background: P.emphasis, color: P.emphasisInk, padding: '2px 22px', borderRadius: 14 }}>
          {d.keyword}
        </div>
        {d.trail !== '' ? <div style={{ ...H, fontSize: 48, color: P.ink }}>{d.trail ?? 'nhận'}</div> : null}
        <div style={{ fontSize: 34, fontWeight: 800, color: P.accent, width: '100%', lineHeight: 1.25 }}>{d.reward}</div>
      </div>
      {l2 > 0.01 ? (
        <div
          style={{
            background: P.cardBg,
            borderRadius: 28,
            border: `2px solid ${P.cardBorder}`,
            boxShadow: P.shadow,
            padding: '26px 30px',
            opacity: l2,
            transform: `translateY(${interpolate(l2, [0, 1], [80, 0])}px)`,
          }}
        >
          <div style={{ ...H, fontSize: 44, color: P.ink, textAlign: 'center', lineHeight: 1.2 }}>{d.question}</div>
          <div style={{ display: 'flex', gap: 16, marginTop: 18 }}>
            {(d.choices || []).map((c: string, i: number) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  fontSize: 30,
                  fontWeight: 800,
                  color: P.ink,
                  border: `3px solid ${P.accent}`,
                  borderRadius: 18,
                  padding: '14px 12px',
                  textAlign: 'center',
                }}
              >
                {c}
              </div>
            ))}
          </div>
          {d.series || series ? (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
              <div style={{ ...H, fontSize: 30, background: P.ink, color: '#FFFFFF', padding: '6px 22px', borderRadius: 10, letterSpacing: 1 }}>
                {d.series || series}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Phụ đề giữa: 1 dòng to, tô màu từ khoá
// ---------------------------------------------------------------------------
const cleanWord = (w: string) => w.replace(/[.,!?:;()—"“”]/g, '').toLowerCase();

/**
 * Số chữ phụ đề đã "sáng" ở thời điểm `sec`. Phụ đề là bản rút gọn của lời đọc nên không ghép 1–1 được;
 * thay vào đó tiến độ = tỉ lệ số chữ ĐÃ ĐỌC (theo mốc chữ) → sáng dần đúng nhịp giọng. Không có mốc → sáng hết.
 */
export const litWordCount = (tokens: number, wordTimes: number[] | undefined, sec: number): number => {
  if (!wordTimes || wordTimes.length === 0) return tokens;
  const spoken = wordTimes.filter((t) => sec >= t - 0.05).length;
  if (spoken >= wordTimes.length) return tokens;
  return Math.min(tokens, Math.ceil((spoken / wordTimes.length) * tokens));
};

const MiddleCaption: React.FC<{ P: StackPalette; cap: StackCaption | null; frame: number; fps: number }> = ({ P, cap, frame, fps }) => {
  if (!cap || cap.hideCaption || !cap.text) return null;
  const local = frame - Math.round(cap.start * fps);
  const pop = spring({ frame: local, fps, config: { damping: 16, stiffness: 200 } });
  const hl = new Set((cap.hl || []).map(cleanWord));
  const tokens = cap.text.split(' ');
  // tokenTimes (mốc từng chữ phụ đề, ghép với chữ được đọc) ưu tiên hơn cách chia tỉ lệ.
  const lit =
    cap.tokenTimes && cap.tokenTimes.length === tokens.length
      ? cap.tokenTimes.filter((t) => frame / fps >= t - 0.03).length
      : litWordCount(tokens.length, cap.wordTimes, frame / fps);
  return (
    <div
      style={{
        position: 'absolute',
        top: CAPTION_Y,
        left: 50,
        right: 50,
        display: 'flex',
        justifyContent: 'center',
        transform: `scale(${0.94 + 0.06 * pop})`,
        opacity: Math.min(1, pop * 1.4),
      }}
    >
      <div style={{ textAlign: 'center', textWrap: 'balance', lineHeight: 1.22, maxWidth: 960 }}>
        {tokens.map((word, i, arr) => {
          const isHl = hl.has(cleanWord(word));
          const on = i < lit;
          return (
            <React.Fragment key={i}>
              <span
                style={{
                  fontSize: 62,
                  fontWeight: 900,
                  color: isHl ? P.captionHl : P.captionInk,
                  background: isHl && on ? `linear-gradient(transparent 58%, ${P.captionHlBg} 58%)` : undefined,
                  opacity: on ? 1 : 0.32,
                }}
              >
                {word}
              </span>
              {i < arr.length - 1 ? <span style={{ fontSize: 62 }}> </span> : null}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
export const StackTemplate: React.FC<StackProps> = ({ theme = 'light', audioFile, hasBgm, scenes, seriesLabel, mascot }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const P = STACK_THEMES[theme] || STACK_THEMES.light;
  const sec = frame / fps;

  let sceneIdx = 0;
  scenes.forEach((sc, i) => {
    if (sec >= sc.start) sceneIdx = i;
  });
  const scene = scenes[sceneIdx];

  let cap: StackCaption | null = null;
  let lastCapStart = scene ? scene.start : 0;
  for (const sc of scenes) {
    for (const c of sc.captions) {
      if (sec >= c.start - 0.04) {
        lastCapStart = c.start;
        // giữ phụ đề trong khoảng nghỉ ngắn giữa 2 câu để chữ không nháy
        if (sec <= c.end + 0.35) cap = c;
      }
    }
  }
  // Tư thế: theo câu đang đọc → theo cảnh → idle. Đổi tư thế thì "nảy" nhẹ.
  const pose = cap?.pose || scene?.pose || 'idle';
  const poseStart = Math.round(lastCapStart * fps);

  return (
    <AbsoluteFill style={{ fontFamily: THEME.fontFamily, backgroundColor: P.bg }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(to right, ${P.grid} 1px, transparent 1px), linear-gradient(to bottom, ${P.grid} 1px, transparent 1px)`,
          backgroundSize: '60px 60px',
        }}
      />

      {audioFile ? <Audio src={staticFile(audioFile)} volume={1.0} /> : null}
      {hasBgm ? <Audio src={staticFile('bgm.mp3')} volume={THEME.audio.bgmVolume} /> : null}
      {scenes.map((sc) =>
        sc.sfx && sc.sfx !== 'none' && STACK_SFX[sc.sfx as StackSfxName] ? (
          // data.sfxAt = chỉ số câu để phát tiếng động (vd. tiếng đếm số khớp lúc thẻ B bắt đầu đếm); mặc định đầu cảnh.
          <Sequence
            key={`sfx-${sc.id}`}
            from={Math.round((sc.captions[sc.data?.sfxAt ?? -1]?.start ?? sc.start) * fps)}
            durationInFrames={Math.round(fps * 2.5)}
          >
            <Audio src={staticFile(STACK_SFX[sc.sfx as StackSfxName].file)} volume={STACK_SFX[sc.sfx as StackSfxName].volume} />
          </Sequence>
        ) : null,
      )}

      {scene?.layout === 'compare_count' ? <CompareCount P={P} scene={scene} frame={frame} fps={fps} /> : null}
      {scene?.layout === 'list_card' ? (
        <ListStack P={P} scene={scene} prev={scenes[sceneIdx - 1]} frame={frame} fps={fps} />
      ) : null}
      {scene?.layout === 'cta_comment' && scenes[sceneIdx - 1]?.layout === 'list_card' ? (
        // Thẻ cuối mờ dần 6 khung khi vào cảnh kết → không chớp màn trống
        (() => {
          const out = interpolate(frame - Math.round(scene.start * fps), [0, 6], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return out > 0 ? (
            <div style={{ position: 'absolute', top: TOP_Y, left: CARD_LEFT, opacity: out, transform: `translateY(${-60 * (1 - out)}px)` }}>
              <ListCard P={P} d={scenes[sceneIdx - 1].data} />
            </div>
          ) : null;
        })()
      ) : null}
      {scene?.layout === 'cta_comment' ? <CtaComment P={P} scene={scene} frame={frame} fps={fps} series={seriesLabel} /> : null}

      {/* Nhãn chuỗi vẽ SAU các thẻ (nằm trên cùng) để thẻ cũ đẩy lên không che */}
      {seriesLabel ? (
        <div style={{ position: 'absolute', top: 206, left: CARD_LEFT, ...H, fontSize: 28, color: P.accent, letterSpacing: 1, zIndex: 5 }}>
          {seriesLabel}
        </div>
      ) : null}

      <MiddleCaption P={P} cap={cap} frame={frame} fps={fps} />

      <div style={{ position: 'absolute', top: MASCOT_Y, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
        <Mascot pose={pose} poseStartFrame={poseStart} theme={theme} config={mascot} size={MASCOT_SIZE} />
      </div>
    </AbsoluteFill>
  );
};
