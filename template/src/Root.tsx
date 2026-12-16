import React from 'react';
import { Composition } from 'remotion';
import { StackProps, StackTemplate } from './StackTemplate';
import { EpisodeProps, VideoTemplate } from './VideoTemplate';

const FPS = 30;

// Chọn khuôn theo props.style: "stack" (thẻ chồng + phụ đề giữa + linh vật) hoặc mặc định (7 bố cục cũ).
type AnyProps = (EpisodeProps & { style?: 'classic' }) | StackProps;

const Switch: React.FC<AnyProps> = (props) =>
  props.style === 'stack' ? <StackTemplate {...(props as StackProps)} /> : <VideoTemplate {...(props as EpisodeProps)} />;

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Video-Series"
      component={Switch as unknown as React.FC<Record<string, unknown>>}
      calculateMetadata={({ props }) => {
        const p = props as unknown as AnyProps;
        return {
          durationInFrames: Math.max(30, Math.ceil((p?.totalDuration || 10) * FPS)),
        };
      }}
      defaultProps={{
        audioFile: '',
        hasBgm: false,
        totalDuration: 10,
        scenes: [],
      }}
      fps={FPS}
      width={1080}
      height={1920}
    />
  );
};
