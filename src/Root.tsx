import React from 'react';
import {Composition, Folder, staticFile} from 'remotion';
import {VictorianReel, ReelProps, FPS, OUTRO_SECONDS} from './VictorianReel';
import {ArchiveReel, ARCHIVE_FPS, ARCHIVE_OUTRO} from './ArchiveReel';
import {ForbiddenVocabulary} from './type/ForbiddenVocabulary';
import {AnatomyOfAThought} from './type/AnatomyOfAThought';
import {LiteraryRebellion} from './type/LiteraryRebellion';
import {ArchitectureOfLanguage} from './type/ArchitectureOfLanguage';
import {TypeProps, TYPE_FPS, TYPE_OUTRO} from './type/kit';
import {HerbariumTalkingHead, HERBARIUM_FPS} from './herbarium/HerbariumTalkingHead';
import {withDefaults, DEFAULTS, merge} from './herbarium/types';
import {PRESETS} from './herbarium/presets';
import {PlateMotion, PLATE_FPS, PLATE_DEFAULTS, PlateMotionProps} from './herbarium/motion/PlateMotion';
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

// The four Peacock Cabinet typography templates all read public/type.json (pipeline/type-templates.mjs).
const TYPE_TEMPLATES: [string, React.FC<TypeProps>][] = [
  ['ForbiddenVocabulary', ForbiddenVocabulary],
  ['AnatomyOfAThought', AnatomyOfAThought],
  ['LiteraryRebellion', LiteraryRebellion],
  ['ArchitectureOfLanguage', ArchitectureOfLanguage],
];

export const RemotionRoot: React.FC = () => {
  return (
    <>
    {TYPE_TEMPLATES.map(([id, C]) => (
      <Composition
        key={id}
        id={id}
        component={C as unknown as React.FC<Record<string, unknown>>}
        width={1080}
        height={1920}
        fps={TYPE_FPS}
        durationInFrames={TYPE_FPS * 4}
        defaultProps={{} as Record<string, unknown>}
        calculateMetadata={async ({props}) => {
          let p = props as unknown as TypeProps;
          if (!p.scenes) {
            const res = await fetch(staticFile('type.json'));
            p = (await res.json()) as TypeProps;
          }
          return {
            durationInFrames: Math.ceil((p.durationSeconds + TYPE_OUTRO) * TYPE_FPS),
            props: p as unknown as Record<string, unknown>,
          };
        }}
      />
    ))}
    {/* Jade in Retrograde · Herbarium Plate talking-head backgrounds (astrology page).
        Rendered by the Background Studio (studio/server.mjs) with --props; the presets below are for browsing in Remotion Studio. */}
    <Composition
      id="PlateMotion"
      component={PlateMotion}
      durationInFrames={PLATE_FPS * PLATE_DEFAULTS.loopSeconds}
      fps={PLATE_FPS}
      width={1080}
      height={1920}
      defaultProps={PLATE_DEFAULTS}
      calculateMetadata={({props}: {props: PlateMotionProps}) => ({durationInFrames: Math.round(PLATE_FPS * props.loopSeconds)})}
    />
    <Composition
      id="HerbariumTalkingHead"
      component={HerbariumTalkingHead}
      width={1080}
      height={1920}
      fps={HERBARIUM_FPS}
      durationInFrames={HERBARIUM_FPS * 30}
      defaultProps={DEFAULTS as unknown as Record<string, unknown>}
      calculateMetadata={async ({props}) => {
        const p = withDefaults(props);
        return {durationInFrames: Math.max(1, Math.round(p.durationSeconds * HERBARIUM_FPS))};
      }}
    />
    <Folder name="Herbarium-presets">
      {PRESETS.map((pr) => (
        <Composition
          key={pr.id}
          id={`Herbarium-${pr.id}`}
          component={HerbariumTalkingHead}
          width={1080}
          height={1920}
          fps={HERBARIUM_FPS}
          durationInFrames={HERBARIUM_FPS * 30}
          defaultProps={merge(DEFAULTS, pr.props) as unknown as Record<string, unknown>}
          calculateMetadata={async ({props}) => ({durationInFrames: Math.round(withDefaults(props).durationSeconds * HERBARIUM_FPS)})}
        />
      ))}
    </Folder>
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
