export interface AnimationConfig {
  fps: number;
  speed: number;
  loop: boolean;
  isPlaying: boolean;
}

export enum TabOption {
  PREVIEW = 'PREVIEW',
  COMPONENT_CODE = 'COMPONENT_CODE',
  USAGE_CODE = 'USAGE_CODE',
}

export interface SpriteInfo {
  rows: number;
  cols: number;
  totalFrames: number; // Total source frames (e.g. 16 for 4x4)
}

export interface TimelineFrame {
  id: string;         // Unique ID for React keys and DnD
  sourceIndex: number; // Which cell of the source image to display (0-15)
  active: boolean;    // Whether this frame is enabled in playback
}