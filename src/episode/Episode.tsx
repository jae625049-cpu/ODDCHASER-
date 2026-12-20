// The long-form composition: reads public/episodes/<slug>/episode.json + timing.json and lays
// every shot on the timeline; plays mix.wav (voice + music + SFX) when it exists.
//   npx remotion render Episode out.mp4 --props='{"slug":"pilot"}'
import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, type CalculateMetadataFunction, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Grade } from '../overlays/Grade';
import type { Episode as EpisodeSpec, Shot3D, Timing } from '../types';
import type { ShotCtx } from './scene';
import { castOf } from './resolve';
import { ShotView } from './ShotView';
import { validate } from './validate';
import { resolveEpisodeCameraMoves } from './camera-plan';

export type EpisodeProps = { slug: string; episode?: EpisodeSpec; timing?: Timing; hasMix?: boolean; lenient?: boolean; review?: boolean };

export const calculateEpisodeMetadata: CalculateMetadataFunction<EpisodeProps> = async ({ props }) => {
  // Universal engine ships without a bundled story. Studio opens safely; a real slug is required to render.
  if (props.slug === '__input_required__') return { durationInFrames: 300, fps: 60, props };
  const base = `episodes/${props.slug}`;
  const episode: EpisodeSpec = await fetch(staticFile(`${base}/episode.json`)).then(r => r.json());
  const timing: Timing = await fetch(staticFile(`${base}/timing.json`)).then(r => {
    if (!r.ok) throw new Error(`no timing.json — run: node tools/episode.mjs draft ${props.slug}`);
    return r.json();
  });
  // Cloud video workers and preflight are intentionally muted and do not build the mix yet.
  // Respect an explicit caller decision so a missing optional mix never creates a noisy 404.
  const hasMix = typeof props.hasMix === 'boolean'
    ? props.hasMix
    : await fetch(staticFile(`${base}/mix.wav`), { method: 'HEAD' }).then(r => r.ok).catch(() => false);
  const problems = validate(episode);
  if (problems.length) {
    const msg = `episode "${props.slug}" has ${problems.length} problem(s):\n- ` + problems.join('\n- ');
    if (props.lenient) console.warn(msg);
    else throw new Error(msg);
  }
  if (timing.shots.length !== episode.shots.length) throw new Error(`timing.json has ${timing.shots.length} shots but episode.json has ${episode.shots.length} — re-run timing-from-srt`);
  const fps = Number(episode.fps ?? timing.fps ?? 60);
  if (fps !== 60 || Number(timing.fps) !== 60) {
    throw new Error(`ODDCHASER is locked to exactly 60 FPS at runtime; episode.json=${episode.fps}, timing.json=${timing.fps}. Regenerate timing-from-srt and do not change the production frame rate.`);
  }
  return { durationInFrames: Math.max(1, Math.ceil(timing.total * 60)), fps: 60, props: { ...props, episode, timing, hasMix } };
};

export const Episode: React.FC<EpisodeProps> = ({ slug, episode, timing, hasMix, review }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Resolve all auto camera moves once, in timeline order. This keeps the plan deterministic
  // across Remotion's out-of-order frame rendering and avoids adjacent repeated moves.
  const renderShots = useMemo(() => resolveEpisodeCameraMoves(episode?.shots || []), [episode]);
  if (!episode || !timing) return null;
  const cast = castOf(episode);
  const f = (s: number) => Math.round(s * fps);
  // continuity context: the previous shot, when both are 3D (the renderer decides flow vs cut)
  const prevCtx = (i: number): ShotCtx | undefined => {
    const p = renderShots[i - 1], c = renderShots[i];
    if (!p || p.kind === 'card' || c.kind === 'card') return undefined;
    const pt = timing.shots[i - 1];
    return { shot: p as Shot3D, dur: Math.max(1, f(pt.start + pt.dur) - f(pt.start)) / fps, start: pt.start, words: pt.words };
  };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {renderShots.map((shot, i) => {
        const tm = timing.shots[i];
        if (!tm) return null;
        // the first shot also covers the narration lead-in (frames before its start), keeping its own time base,
        // so the video never opens on empty frames
        const s0 = f(tm.start), from = i === 0 ? 0 : s0;
        // Cover the final partial frame so the visual timeline cannot end a frame before the MP3.
        const endFrame = i === episode.shots.length - 1 ? Math.ceil(timing.total * fps) : f(tm.start + tm.dur);
        const len = Math.max(1, endFrame - from), dur = Math.max(1, endFrame - s0) / fps;
        return (
          <Sequence key={i} from={from} durationInFrames={len} name={`${i} ${shot.kind === 'card' ? 'card:' + shot.card : (shot as { set: string }).set}`}>
            <ShotView shot={shot} t={(frame - s0) / fps} dur={dur} cast={cast} frame={frame} words={tm.words} start={tm.start}
              prev={prevCtx(i)} review={review ? `#${i} ${shot.id || ''}` : undefined} />
          </Sequence>
        );
      })}
      <Grade vignette={0.55} grain={0.03} />
      {hasMix && !review && <Audio src={staticFile(`episodes/${slug}/mix.wav`)} />}
    </AbsoluteFill>
  );
};
