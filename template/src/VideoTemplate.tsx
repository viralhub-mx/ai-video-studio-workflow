import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { THEME } from './theme';

const C = THEME.colors;
// Kiểu chữ tiêu đề (Oswald) dùng chung cho tiêu đề, số liệu lớn, câu chốt.
const H: React.CSSProperties = { fontFamily: THEME.headingFontFamily, fontWeight: THEME.headingFontWeight };

export interface CaptionPhrase {
  text: string;
  hl: string[];
  start: number;
  end: number;
  hideCaption?: boolean;
}

export interface SceneItem {
  id: string;
  badge: string;
  layout:
    | 'hook_stat'
    | 'compare_rows'
    | 'compare_cols'
    | 'grid_4'
    | 'flow_steps'
    | 'warm_text'
    | 'cta_choice';
  title?: string;
  highlightTitle?: string;
  start: number;
  end: number;
  data: Record<string, any>;
  captions: CaptionPhrase[];
  sfx?: 'tach' | 'ting' | 'none';
}

// `type` (không dùng `interface`) để tương thích ràng buộc Record<string, unknown>
// của <Composition component> trong Remotion 4 (tsc báo lỗi TS2322 nếu dùng interface).
export type EpisodeProps = {
  audioFile: string;
  hasBgm?: boolean;
  totalDuration: number;
  // Tên file mốc từng chữ (<id>_words.json) do run_batch.py xuất — chưa dùng trong khuôn, để dành cho phụ đề karaoke.
  wordsFile?: string | null;
  scenes: SceneItem[];
};

const CanvasBackground: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: C.bg,
      backgroundImage: THEME.canvas.showGraphGrid
        ? [
            `linear-gradient(to right, ${THEME.canvas.gridLine} 1px, transparent 1px)`,
            `linear-gradient(to bottom, ${THEME.canvas.gridLine} 1px, transparent 1px)`,
            `linear-gradient(to right, ${THEME.canvas.gridLineFine} 1px, transparent 1px)`,
            `linear-gradient(to bottom, ${THEME.canvas.gridLineFine} 1px, transparent 1px)`,
          ].join(', ')
        : undefined,
      backgroundSize: '120px 120px, 120px 120px, 30px 30px, 30px 30px',
    }}
  >
    <div
      style={{
        position: 'absolute',
        top: 420,
        left: '50%',
        width: 980,
        height: 980,
        transform: 'translateX(-50%)',
        borderRadius: '50%',
        background: `radial-gradient(circle, ${THEME.canvas.glowColor} 0%, transparent 68%)`,
        pointerEvents: 'none',
      }}
    />
  </AbsoluteFill>
);

const SmoothFade: React.FC<{ localFrame: number; fps: number; children: React.ReactNode }> = ({
  localFrame,
  fps,
  children,
}) => {
  const s = spring({ frame: localFrame, fps, config: { damping: 24, stiffness: 105 } });
  const fade = interpolate(localFrame, [0, THEME.canvas.fadeFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ opacity: fade, transform: `translateY(${interpolate(s, [0, 1], [16, 0])}px)` }}>
      {children}
    </AbsoluteFill>
  );
};

const SceneRenderer: React.FC<{ scene: SceneItem }> = ({ scene }) => {
  const d = scene.data || {};
  const renderTitle = () =>
    scene.title ? (
      <div style={{ ...H, fontSize: 60, color: C.inkLight, textAlign: 'center', lineHeight: 1.15 }}>
        {scene.title}{' '}
        {scene.highlightTitle ? <span style={{ color: C.accentBright }}>{scene.highlightTitle}</span> : null}
      </div>
    ) : null;

  if (scene.layout === 'hook_stat') {
    return (
      <div style={{ position: 'absolute', top: 385, left: 48, right: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
        <div
          style={{
            width: '100%',
            backgroundColor: C.cardBg,
            borderRadius: 30,
            padding: '44px 34px',
            boxShadow: '0 28px 64px rgba(0,0,0,0.55)',
            border: `4px solid ${C.primary}`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26, flexWrap: 'wrap' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ ...H, fontSize: 96, color: C.inkDark, lineHeight: 1.1 }}>{d.leftVal}</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: C.mutedDark, marginTop: 8 }}>{d.leftSub}</div>
            </div>
            <div style={{ fontSize: 64, fontWeight: 900, color: C.primary }}>{d.arrow || '≠'}</div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ ...H, fontSize: 96, color: d.rightColor === 'green' ? C.positive : C.negative, lineHeight: 1.1 }}>
                {d.rightVal}
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, color: d.rightColor === 'green' ? C.positive : C.negative, marginTop: 8 }}>
                {d.rightSub}
              </div>
            </div>
          </div>
          <div
            style={{
              backgroundColor: C.inkDark,
              color: C.accentBright,
              ...H,
              fontSize: 44,
              padding: '16px 34px',
              borderRadius: 18,
              textAlign: 'center',
            }}
          >
            {d.punchline}
          </div>
        </div>
      </div>
    );
  }

  if (scene.layout === 'compare_rows') {
    return (
      <div style={{ position: 'absolute', top: 375, left: 48, right: 48, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {renderTitle()}
        {(d.rows || []).map((r: any, i: number) => {
          const color = r.tone === 'red' ? C.negative : r.tone === 'green' ? C.positive : C.primary;
          return (
            <div
              key={i}
              style={{
                backgroundColor: C.cardBg,
                borderRadius: 26,
                padding: '32px 34px',
                borderLeft: `12px solid ${color}`,
                boxShadow: '0 22px 48px rgba(0,0,0,0.45)',
              }}
            >
              <div style={{ fontSize: 30, fontWeight: 900, color }}>{r.tag}</div>
              <div style={{ fontSize: 40, fontWeight: 900, color: C.inkDark, marginTop: 8, lineHeight: 1.2 }}>{r.main}</div>
              {r.sub ? <div style={{ fontSize: 27, fontWeight: 700, color: C.mutedDark, marginTop: 6 }}>{r.sub}</div> : null}
            </div>
          );
        })}
      </div>
    );
  }

  if (scene.layout === 'compare_cols') {
    return (
      <div style={{ position: 'absolute', top: 365, left: 48, right: 48, display: 'flex', flexDirection: 'column', gap: 26 }}>
        {renderTitle()}
        <div style={{ display: 'flex', gap: 22 }}>
          {(d.cols || []).map((c: any, i: number) => {
            const color = c.tone === 'red' ? C.negative : C.positive;
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  backgroundColor: C.cardBg,
                  borderRadius: 28,
                  padding: '34px 26px',
                  borderTop: `10px solid ${color}`,
                  boxShadow: '0 24px 52px rgba(0,0,0,0.48)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                }}
              >
                <div style={{ fontSize: 42, fontWeight: 900, color, lineHeight: 1 }}>{c.icon}</div>
                <div style={{ fontSize: 36, fontWeight: 900, color: C.inkDark, lineHeight: 1.2 }}>{c.head}</div>
                {(c.points || []).map((pt: string, j: number) => (
                  <div key={j} style={{ fontSize: 28, fontWeight: 700, color: C.mutedDark, lineHeight: 1.32 }}>
                    • {pt}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (scene.layout === 'grid_4') {
    return (
      <div style={{ position: 'absolute', top: 355, left: 48, right: 48, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {renderTitle()}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
          {(d.items || []).map((it: any, i: number) => (
            <div
              key={i}
              style={{
                backgroundColor: C.cardBg,
                borderRadius: 26,
                padding: '30px 24px',
                borderTop: `8px solid ${C.primary}`,
                boxShadow: '0 22px 48px rgba(0,0,0,0.45)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ ...H, fontSize: 34, color: C.primary }}>{it.num}</div>
              <div style={{ fontSize: 36, fontWeight: 900, color: C.inkDark, lineHeight: 1.16 }}>{it.name}</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: C.mutedDark, lineHeight: 1.3 }}>{it.desc}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (scene.layout === 'flow_steps') {
    return (
      <div style={{ position: 'absolute', top: 345, left: 48, right: 48, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {renderTitle()}
        {(d.steps || []).map((st: any, i: number) => (
          <div
            key={i}
            style={{
              backgroundColor: C.cardBg,
              borderRadius: 22,
              padding: '22px 28px',
              boxShadow: '0 18px 40px rgba(0,0,0,0.42)',
              border: `3px solid ${C.primary}`,
              display: 'flex',
              alignItems: 'center',
              gap: 20,
            }}
          >
            <div
              style={{
                minWidth: 64,
                height: 64,
                borderRadius: 16,
                backgroundColor: i === d.steps.length - 1 ? C.accent : C.primary,
                color: i === d.steps.length - 1 ? C.inkDark : '#FFFFFF',
                ...H,
                fontSize: 38,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {st.num}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 34, fontWeight: 900, color: C.inkDark, lineHeight: 1.18 }}>{st.title}</div>
              {st.sub ? <div style={{ fontSize: 25, fontWeight: 700, color: C.mutedDark, marginTop: 4 }}>{st.sub}</div> : null}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (scene.layout === 'warm_text') {
    return (
      <div style={{ position: 'absolute', top: 670, left: 56, right: 56, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
        <div style={{ ...H, fontSize: 76, color: C.inkLight, textAlign: 'center', lineHeight: 1.2 }}>{d.line1}</div>
        <div style={{ ...H, fontSize: 76, color: C.accentBright, textAlign: 'center', lineHeight: 1.2 }}>{d.line2}</div>
      </div>
    );
  }

  // cta_choice
  return (
    <div style={{ position: 'absolute', top: 445, left: 48, right: 48 }}>
      <div
        style={{
          backgroundColor: C.cardBg,
          borderRadius: 30,
          padding: '42px 36px',
          boxShadow: '0 28px 64px rgba(0,0,0,0.55)',
          borderTop: `10px solid ${C.accent}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
        }}
      >
        <div style={{ ...H, fontSize: 54, color: C.inkDark, lineHeight: 1.2, textAlign: 'center' }}>{d.heading}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {(d.choices || []).map((ch: any, i: number) => (
            <div
              key={i}
              style={{
                backgroundColor: '#FFFFFF',
                border: `3px solid ${C.primary}`,
                borderRadius: 20,
                padding: '22px 26px',
                display: 'flex',
                alignItems: 'center',
                gap: 20,
              }}
            >
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 16,
                  backgroundColor: C.primary,
                  color: '#FFFFFF',
                  ...H,
                  fontSize: 38,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {ch.num}
              </div>
              <div style={{ fontSize: 36, fontWeight: 900, color: C.inkDark }}>{ch.label}</div>
            </div>
          ))}
        </div>
        <div
          style={{
            backgroundColor: C.inkDark,
            color: C.accentBright,
            fontSize: 36,
            fontWeight: 900,
            padding: '22px 28px',
            borderRadius: 20,
            textAlign: 'center',
          }}
        >
          💬 {d.cta}
        </div>
      </div>
    </div>
  );
};

export const VideoTemplate: React.FC<EpisodeProps> = ({ audioFile, hasBgm, scenes }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;
  const f = (sec: number) => Math.round(sec * fps);

  let activeBadge = scenes[0]?.badge || 'SERIES KIẾN THỨC';
  let activeCaption: CaptionPhrase | null = null;

  for (const sc of scenes) {
    if (currentSec >= sc.start && currentSec <= sc.end) {
      activeBadge = sc.badge;
    }
    for (const c of sc.captions) {
      if (currentSec >= c.start - 0.04 && currentSec <= c.end + 0.14) {
        activeCaption = c;
      }
    }
  }

  return (
    <AbsoluteFill style={{ fontFamily: THEME.fontFamily }}>
      <CanvasBackground />

      {/* Top Safe-Zone Badge */}
      <div style={{ position: 'absolute', top: THEME.safeZone.topBadgeY, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 20 }}>
        <div
          style={{
            backgroundColor: C.accent,
            color: C.inkDark,
            fontSize: 28,
            fontWeight: 900,
            padding: '12px 32px',
            borderRadius: 14,
            letterSpacing: '0.8px',
            boxShadow: '0 10px 26px rgba(0,0,0,0.34)',
          }}
        >
          {activeBadge}
        </div>
      </div>

      {/* Audio */}
      {audioFile ? <Audio src={staticFile(audioFile)} volume={1.0} /> : null}
      {hasBgm ? <Audio src={staticFile('bgm.mp3')} volume={THEME.audio.bgmVolume} /> : null}

      {/* Scenes & Gentle SFX */}
      {scenes.map((sc, idx) => {
        const startF = idx === 0 ? 0 : f(sc.start);
        const endF = f(sc.end);
        const durF = Math.max(15, endF - startF);
        return (
          <React.Fragment key={sc.id}>
            {sc.sfx === 'tach' && idx > 0 ? (
              <Sequence from={startF} durationInFrames={18}>
                <Audio src={staticFile('sfx_tach.wav')} volume={THEME.audio.sfxTachVolume} />
              </Sequence>
            ) : null}
            {sc.sfx === 'ting' ? (
              <Sequence from={startF + Math.round(durF * 0.55)} durationInFrames={30}>
                <Audio src={staticFile('sfx_ting.wav')} volume={THEME.audio.sfxTingVolume} />
              </Sequence>
            ) : null}
            <Sequence from={startF} durationInFrames={durF}>
              {idx === 0 ? (
                <SceneRenderer scene={sc} />
              ) : (
                <SmoothFade localFrame={frame - startF} fps={fps}>
                  <SceneRenderer scene={sc} />
                </SmoothFade>
              )}
            </Sequence>
          </React.Fragment>
        );
      })}

      {/* Safe-Zone Balanced Captions */}
      {activeCaption && !activeCaption.hideCaption ? (
        <div
          style={{
            position: 'absolute',
            bottom: THEME.safeZone.captionBottom,
            left: 56,
            right: 56,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 30,
          }}
        >
          <div
            style={{
              maxWidth: 880,
              backgroundColor: C.captionBg,
              border: `1.5px solid ${C.captionBorder}`,
              borderRadius: 22,
              padding: '18px 30px',
              boxShadow: '0 14px 34px rgba(0,0,0,0.48)',
              textAlign: 'center',
              textWrap: 'balance',
              lineHeight: 1.26,
            }}
          >
            {activeCaption.text.split(' ').map((word, i, arr) => {
              const clean = word.replace(/[.,!?:;()—]/g, '').toLowerCase();
              const isHl = activeCaption!.hl.map((h) => h.toLowerCase()).includes(clean);
              return (
                <span
                  key={i}
                  style={{
                    fontFamily: THEME.fontFamily,
                    fontSize: 50,
                    fontWeight: 900,
                    color: isHl ? C.accentBright : '#FFFFFF',
                  }}
                >
                  {word}
                  {i < arr.length - 1 ? ' ' : ''}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
