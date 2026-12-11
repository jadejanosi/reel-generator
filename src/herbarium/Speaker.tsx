// The speaker's footage over the background: a video with transparency, green-screen footage
// (keyed here, frame by frame, with no paid service), or an ordinary video shown as a framed plate.
// Faces and bodies are never warped: only uniform scaling, moving and cropping.
import React, {useCallback, useRef} from 'react';
import {AbsoluteFill, OffthreadVideo, staticFile} from 'remotion';
import type {BgProps} from './types';
import type {Layout} from './layout';
import {INK, LINEN, PARCHMENT, OCHRE} from './theme';

const hexRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mediaSrc = (src: string) => (/^(https?:|blob:|data:)/.test(src) ? src : staticFile(src));

// Chroma key in YCbCr space: distance from the key color's chroma decides transparency.
// The transparency mask is computed at half size (fast, and its upscaling softens edges naturally);
// the picture itself is always drawn at full resolution, so skin and features are untouched.
const keyMask = (img: ImageData, key: number[], tol: number, soft: number) => {
  const d = img.data;
  const kcb = -0.168736 * key[0] - 0.331264 * key[1] + 0.5 * key[2];
  const kcr = 0.5 * key[0] - 0.418688 * key[1] - 0.081312 * key[2];
  const lo = tol * 120;
  const hi = lo + Math.max(1, soft * 120);
  const lo2 = lo * lo;
  const hi2 = hi * hi;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const cb = -0.168736 * r - 0.331264 * g + 0.5 * b - kcb;
    const cr = 0.5 * r - 0.418688 * g - 0.081312 * b - kcr;
    const q = cb * cb + cr * cr;
    d[i + 3] = q <= lo2 ? 0 : q >= hi2 ? 255 : Math.round(((Math.sqrt(q) - lo) / (hi - lo)) * 255);
  }
  return img;
};
// Removes the green cast that the screen reflects onto hair and edges.
const despill = (img: ImageData, amount: number) => {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lim = r > b ? r : b;
    if (g > lim) d[i + 1] = g - (g - lim) * amount;
  }
  return img;
};

const KeyedVideo: React.FC<{src: string; p: BgProps['speaker']; style: React.CSSProperties}> = ({src, p, style}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  const onVideoFrame = useCallback(
    (frame: CanvasImageSource) => {
      const c = canvas.current;
      if (!c) return;
      const fw = (frame as HTMLVideoElement).videoWidth || (frame as ImageBitmap).width || 1080;
      const fh = (frame as HTMLVideoElement).videoHeight || (frame as ImageBitmap).height || 1920;
      if (c.width !== fw) c.width = fw;
      if (c.height !== fh) c.height = fh;
      if (!maskRef.current) maskRef.current = document.createElement('canvas');
      const mk = maskRef.current;
      const mw = Math.max(1, Math.round(fw / 2));
      const mh = Math.max(1, Math.round(fh / 2));
      if (mk.width !== mw) mk.width = mw;
      if (mk.height !== mh) mk.height = mh;
      const mctx = mk.getContext('2d', {willReadFrequently: true});
      const ctx = c.getContext('2d', {willReadFrequently: p.keySpill > 0});
      if (!ctx || !mctx) return;
      mctx.drawImage(frame, 0, 0, mw, mh);
      mctx.putImageData(keyMask(mctx.getImageData(0, 0, mw, mh), hexRgb(p.keyColor), p.keyTolerance, Math.max(0.02, p.edgeSoftness / 120)), 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, fw, fh);
      ctx.drawImage(frame, 0, 0, fw, fh);
      if (p.keySpill > 0) ctx.putImageData(despill(ctx.getImageData(0, 0, fw, fh), p.keySpill), 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mk, 0, 0, fw, fh);
      ctx.globalCompositeOperation = 'source-over';
    },
    [p.keyColor, p.keyTolerance, p.edgeSoftness, p.keySpill],
  );
  return (
    <>
      <OffthreadVideo src={src} volume={p.volume} onVideoFrame={onVideoFrame} style={{...style, opacity: 0}} />
      <canvas ref={canvas} style={style} />
    </>
  );
};

export const Speaker: React.FC<{p: BgProps; L: Layout}> = ({p, L}) => {
  const s = p.speaker;
  if (s.source === 'none' || !s.src) return null;
  const src = mediaSrc(s.src);
  // Footage box: the placement's frame, scaled about its bottom center, then moved.
  const plate = s.source === 'ordinary' && s.plate;
  const fr = L.speakerFrame;
  let w = fr.w * s.scale;
  let h = fr.h * s.scale;
  let x = fr.x + (fr.w - w) / 2 + s.x;
  let y = fr.y + fr.h - h + s.y;
  if (plate) {
    // A framed plate fits the speaker area, above Instagram's caption zone, so the background shows around it.
    const top = L.speaker.y;
    const bottom = Math.min(L.speaker.y + L.speaker.h, 1920 - 300);
    h = (bottom - top) * s.scale;
    w = h * (fr.w / fr.h);
    x = L.speaker.x + (L.speaker.w - w) / 2 + s.x;
    y = bottom - h + s.y;
  }
  // Cropping keeps the footage where it is and trims its edges.
  const cl = s.cropLeft * w, cr = s.cropRight * w, ct = s.cropTop * h, cb = s.cropBottom * h;
  const inner: React.CSSProperties = {position: 'absolute', left: -cl, top: -ct, width: w, height: h, objectFit: 'cover'};
  const box: React.CSSProperties = {position: 'absolute', left: x + cl, top: y + ct, width: Math.max(1, w - cl - cr), height: Math.max(1, h - ct - cb), overflow: 'hidden'};
  const feather = Math.max(0, s.edgeSoftness);
  return (
    <AbsoluteFill>
      {plate ? (
        // A mounted specimen plate: linen mat, ink rule, ochre corner marks.
        <div style={{position: 'absolute', left: box.left as number - 22, top: box.top as number - 22, width: (box.width as number) + 44, height: (box.height as number) + 44, background: LINEN, outline: `2px solid ${INK}`, outlineOffset: -8}} />
      ) : null}
      <div style={box}>
        {s.source === 'greenscreen' ? (
          <KeyedVideo src={src} p={s} style={inner} />
        ) : (
          <OffthreadVideo src={src} volume={s.volume} transparent={s.source === 'transparent'} style={inner} />
        )}
        {s.source === 'ordinary' && !plate && feather > 0 ? (
          // Soft edges for ordinary footage, fading into parchment (gradients, not masks, to keep rendering stable).
          <>
            <div style={{position: 'absolute', left: 0, top: 0, right: 0, height: feather, background: `linear-gradient(${PARCHMENT}, transparent)`}} />
            <div style={{position: 'absolute', left: 0, bottom: 0, right: 0, height: feather, background: `linear-gradient(transparent, ${PARCHMENT})`}} />
            <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: feather, background: `linear-gradient(90deg, ${PARCHMENT}, transparent)`}} />
            <div style={{position: 'absolute', right: 0, top: 0, bottom: 0, width: feather, background: `linear-gradient(90deg, transparent, ${PARCHMENT})`}} />
          </>
        ) : null}
      </div>
      {plate
        ? [[-22, -22], [1, -22], [-22, 1], [1, 1]].map(([dx, dy], i) => (
            <div key={i} style={{position: 'absolute', width: 10, height: 10, background: OCHRE, transform: 'rotate(45deg)',
              left: (box.left as number) + (dx > 0 ? (box.width as number) + 12 : dx + 6) , top: (box.top as number) + (dy > 0 ? (box.height as number) + 12 : dy + 6)}} />
          ))
        : null}
    </AbsoluteFill>
  );
};
