// Where things go for each speaker placement. Nothing important is drawn inside `face`,
// the speaker area stays calm, and ornament gathers at the edges and the free side.
import type {BgProps, Placement} from './types';

export const W = 1080;
export const H = 1920;
export type Rect = {x: number; y: number; w: number; h: number};
export type Circle = {cx: number; cy: number; r: number};

export type Layout = {
  placement: Placement;
  face: Rect; // keep clear: the speaker's head
  speaker: Rect; // the speaker's body, kept calm
  feature: Circle; // the main diagram
  side: Rect | null; // free column beside the speaker (left/right placements)
  panels: Rect[]; // free areas for secondary illustrations
  halo: boolean; // true when the main diagram rings the speaker instead of sitting beside them
  top: Rect; // band above the speaker, inside the safe zone
  headline: Rect; // where the hook goes
  subtitle: Rect; // where subtitles go
  corners: {x: number; y: number}[]; // ornament anchors
  calmCenter: {x: number; y: number}; // face center, for fading things near it
  speakerFrame: {x: number; y: number; w: number; h: number}; // footage box before user offsets
};

export const layoutFor = (p: BgProps): Layout => {
  const s = p.safe;
  const top: Rect = {x: s.left, y: s.top, w: W - s.left - s.right, h: 380};
  const subtitle: Rect = {x: 90, y: H - s.bottom - 190, w: W - 180, h: 170};
  const corners = [
    {x: 120, y: 150},
    {x: W - 120, y: 150},
    {x: 110, y: H - 140},
    {x: W - 110, y: H - 140},
  ];
  switch (p.placement) {
    case 'left': {
      const face = {x: 90, y: 640, w: 470, h: 520};
      return {
        placement: 'left', face, speaker: {x: 0, y: 600, w: 700, h: H - 600},
        feature: {cx: 868, cy: 790, r: 255}, side: {x: 690, y: 560, w: W - 690 - 30, h: 900},
        panels: [{x: 720, y: 1150, w: 320, h: 400}], halo: false,
        top, headline: {x: s.left, y: s.top, w: W - s.left - s.right, h: 330}, subtitle, corners,
        calmCenter: {x: face.x + face.w / 2, y: face.y + face.h / 2},
        speakerFrame: {x: -230, y: 0, w: W, h: H},
      };
    }
    case 'right': {
      const face = {x: W - 90 - 470, y: 640, w: 470, h: 520};
      return {
        placement: 'right', face, speaker: {x: W - 700, y: 600, w: 700, h: H - 600},
        feature: {cx: 212, cy: 790, r: 255}, side: {x: 30, y: 560, w: 360, h: 900},
        panels: [{x: 40, y: 1150, w: 320, h: 400}], halo: false,
        top, headline: {x: s.left, y: s.top, w: W - s.left - s.right, h: 330}, subtitle, corners,
        calmCenter: {x: face.x + face.w / 2, y: face.y + face.h / 2},
        speakerFrame: {x: 230, y: 0, w: W, h: H},
      };
    }
    case 'lower': {
      const face = {x: 345, y: 1120, w: 390, h: 400};
      return {
        placement: 'lower', face, speaker: {x: 170, y: 1080, w: 740, h: H - 1080},
        feature: {cx: W / 2, cy: 800, r: 215}, side: null,
        panels: [{x: 50, y: 1080, w: 260, h: 420}, {x: W - 310, y: 1080, w: 260, h: 420}], halo: false,
        top, headline: {x: s.left, y: s.top, w: W - s.left - s.right, h: 200}, subtitle, corners,
        calmCenter: {x: face.x + face.w / 2, y: face.y + face.h / 2},
        // Smaller speaker, anchored to the bottom.
        speakerFrame: {x: (W - W * 0.6) / 2, y: H - H * 0.6, w: W * 0.6, h: H * 0.6},
      };
    }
    default: {
      const face = {x: 315, y: 640, w: 450, h: 520};
      return {
        placement: 'center', face, speaker: {x: 110, y: 600, w: W - 220, h: H - 600},
        // The main diagram rings the speaker, hugging the frame edges; secondary pieces sit beside the head.
        feature: {cx: W / 2, cy: 960, r: 505}, side: null,
        panels: [{x: 50, y: 600, w: 250, h: 620}, {x: W - 300, y: 600, w: 250, h: 620}], halo: true,
        top, headline: {x: s.left, y: s.top, w: W - s.left - s.right, h: 330}, subtitle, corners,
        calmCenter: {x: face.x + face.w / 2, y: face.y + face.h / 2},
        speakerFrame: {x: 0, y: 0, w: W, h: H},
      };
    }
  }
};

// 0 inside the face zone, rising to 1 well away from it: used to fade ornament near the face.
export const calmFactor = (L: Layout, x: number, y: number, margin = 160): number => {
  const f = L.face;
  const dx = Math.max(f.x - x, 0, x - (f.x + f.w));
  const dy = Math.max(f.y - y, 0, y - (f.y + f.h));
  const d = Math.hypot(dx, dy);
  return Math.min(1, d / margin);
};

export const inRect = (r: Rect, x: number, y: number, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
