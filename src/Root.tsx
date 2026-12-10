import React from 'react';
import {Composition, staticFile} from 'remotion';
import {VictorianReel, ReelProps, FPS, OUTRO_SECONDS} from './VictorianReel';
import {ArchiveReel, ARCHIVE_FPS, ARCHIVE_OUTRO} from './ArchiveReel';
import {TransitReel, TransitProps, TRANSIT_FPS, TRANSIT_OUTRO} from './TransitReel';

const placeholder: ReelProps = {
  series: 'A Cabinet of Curiosities',
  issue: 'No. I',
  title: 'Run the generator first',
  subtitle: 'python pipeline/make_reel.py stories/example.txt',
  audio: null,
  durationSeconds: 4,
  scenes: [],
  words: [],
  sources: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
    <Composition
      id="VictorianReel"
      component={VictorianReel}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 4}
      defaultProps={placeholder}
      calculateMetadata={async ({props}) => {
        // When rendering from the command line, props come from public/reel.json.
        let p = props;
        if (!p.audio) {
          try {
            const res = await fetch(staticFile('reel.json'));
            if (res.ok) p = (await res.json()) as ReelProps;
          } catch {
            // keep the placeholder
          }
        }
        return {
          durationInFrames: Math.ceil((p.durationSeconds + OUTRO_SECONDS) * FPS),
          props: p,
        };
      }}
    />
    <Composition
      id="ArchiveReel"
      component={ArchiveReel as unknown as React.FC<Record<string, unknown>>}
      width={1080}
      height={1920}
      fps={ARCHIVE_FPS}
      durationInFrames={ARCHIVE_FPS * 4}
      defaultProps={placeholder as unknown as Record<string, unknown>}
      calculateMetadata={async ({props}) => {
        // Props come from public/reel.json, written by pipeline/make-reel.mjs (STYLE: archive).
        let p = props as unknown as ReelProps;
        try {
          const res = await fetch(staticFile('reel.json'));
          if (res.ok) p = (await res.json()) as ReelProps;
        } catch {
          // keep the placeholder
        }
        return {
          durationInFrames: Math.ceil((p.durationSeconds + ARCHIVE_OUTRO) * ARCHIVE_FPS),
          props: p as unknown as Record<string, unknown>,
        };
      }}
    />
    <Composition
      id="TransitReel"
      component={TransitReel as unknown as React.FC<Record<string, unknown>>}
      width={1080}
      height={1920}
      fps={TRANSIT_FPS}
      durationInFrames={TRANSIT_FPS * 4}
      defaultProps={{} as Record<string, unknown>}
      calculateMetadata={async ({props}) => {
        // Props come from public/transit.json, written by pipeline/transit.mjs.
        let p = props as unknown as TransitProps;
        if (!p.frames) {
          const res = await fetch(staticFile('transit.json'));
          p = (await res.json()) as TransitProps;
        }
        return {
          durationInFrames: Math.ceil((p.durationSeconds + (p.outro === false ? 0 : TRANSIT_OUTRO)) * TRANSIT_FPS),
          props: p as unknown as Record<string, unknown>,
        };
      }}
    />
    </>
  );
};
