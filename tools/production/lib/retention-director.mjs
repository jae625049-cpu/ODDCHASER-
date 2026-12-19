const HOOK_TERMS = [
  'suddenly','impossible','mystery','secret','disappeared','vanished','danger',
  'what if','why','time stopped','time froze','everything stopped','behind you',
  'فجأة','اختفى','اختفت','سر','لغز','خطر','توقف الزمن','الزمن'
];
const STORY_TERMS = [
  'realized','discovered','revealed','but then','however','until','because',
  'decided','saved','failed','promise','countdown','before it was too late',
  'اكتشف','لكن','وفجأة','حتى','قرر','أنقذ','فشل','قبل فوات الأوان'
];
const unique = values => [...new Set(values.filter(Boolean))];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const textOf = shot => [shot?.vo, ...(shot?.overlays || []).map(x => x.text || x.big || x.headline || '')]
  .filter(Boolean).join(' ').toLocaleLowerCase();
const is3d = shot => shot && (shot.kind === undefined || shot.kind === '3d');
const cameraSize = shot => shot?.camera?.shot || 'unspecified';
const cameraMove = shot => shot?.camera?.move || 'static';
const shotSet = shot => shot?.set || null;

function timingFor(timing, count) {
  const rows = Array.isArray(timing?.shots) ? timing.shots : [];
  if (rows.length !== count) return null;
  return rows.map(row => Number(row?.dur)).every(Number.isFinite)
    ? rows.map(row => Math.max(0, Number(row.dur)))
    : null;
}

/**
 * Deterministic editorial heuristics, not a prediction of platform retention or views.
 * Does not mutate the episode and never changes authored story decisions.
 */
export function analyzeRetention(episode, timing = null) {
  if (!episode || !Array.isArray(episode.shots) || episode.shots.length === 0) {
    throw new Error('Retention analysis requires an episode with a non-empty shots array.');
  }
  const shots = episode.shots;
  const threeD = shots.filter(is3d);
  const first = shots.slice(0, Math.min(3, shots.length));
  const firstText = first.map(textOf).join(' ');
  const sizes = unique(threeD.map(cameraSize));
  const moves = unique(threeD.map(cameraMove));
  const sets = unique(threeD.map(shotSet));
  const palettes = unique(threeD.map(s => s.time || null));
  const props = unique(threeD.flatMap(s => (s.props || []).map(p => p.type)));
  const overlayTypes = unique(shots.flatMap(s => (s.overlays || []).map(o => o.type)));
  const hookSignals = HOOK_TERMS.filter(term => firstText.includes(term));
  const storySignals = STORY_TERMS.filter(term => shots.map(textOf).join(' ').includes(term));
  const firstActorCount = first.reduce((n, s) => n + (s.actors || []).filter(a => !a.hidden).length, 0);
  const firstCrowdCount = first.reduce((n, s) => n + Math.max(0, Number(s.crowd?.count) || 0), 0);
  const firstHasVisualAnchor = first.some(s => (s.props || []).length || (s.overlays || []).length || s.fx?.particles);
  const firstSizeVariety = unique(first.filter(is3d).map(cameraSize)).length;
  const durations = timingFor(timing, shots.length);
  const durationKnown = Boolean(durations);
  const firstDuration = durationKnown ? durations.slice(0, 3).reduce((a,b)=>a+b,0) : null;
  const repeatedSizeRuns = [];
  let runSize = null, runStart = 0, runLength = 0;
  for (let i=0;i<shots.length;i++) {
    if (!is3d(shots[i])) { runSize=null; runLength=0; continue; }
    const size = cameraSize(shots[i]);
    if (size === runSize) runLength++;
    else {
      if (runLength >= 4) repeatedSizeRuns.push({start:runStart+1,length:runLength,size:runSize});
      runSize=size; runStart=i; runLength=1;
    }
  }
  if (runLength >= 4) repeatedSizeRuns.push({start:runStart+1,length:runLength,size:runSize});

  const hookScore = clamp(
    (hookSignals.length ? 9 + Math.min(6, hookSignals.length * 2) : 0) +
    Math.min(5, firstActorCount) +
    (firstHasVisualAnchor ? 3 : 0) +
    Math.min(4, firstSizeVariety * 2) +
    (firstCrowdCount ? 2 : 0), 0, 25
  );
  const varietyScore = clamp(
    Math.min(10, sizes.length * 2.5) +
    Math.min(10, moves.filter(m => m !== 'static' && m !== 'auto').length * 2.5) +
    (repeatedSizeRuns.length ? Math.max(0, 5 - repeatedSizeRuns.length * 2) : 5), 0, 25
  );
  const worldScore = clamp(
    Math.min(8, sets.length * 2) +
    Math.min(5, palettes.length) +
    Math.min(4, props.length) +
    Math.min(3, overlayTypes.length) +
    (threeD.some(s => (s.crowd?.count || 0) > 0) ? 2 : 0), 0, 22
  );
  let pacingScore = 10;
  if (durationKnown) {
    const longRuns = [];
    let accum = 0;
    for (let i=0;i<durations.length;i++) {
      accum = durations[i] > 0 ? accum + durations[i] : 0;
      if (accum > 18) longRuns.push(i+1);
      if (durations[i] <= 18) accum = 0;
    }
    pacingScore = clamp(20 - longRuns.length * 4 -
      (firstDuration !== null && firstDuration > 18 ? 4 : 0), 0, 20);
  } else {
    pacingScore = null;
  }
  const storyScore = clamp(Math.min(6, storySignals.length * 1.5) +
    (sets.length > 1 ? 2 : 0) + (sizes.length >= 3 ? 2 : 0), 0, 10);
  const scored = [hookScore, varietyScore, worldScore, storyScore, ...(pacingScore === null ? [] : [pacingScore])];
  const maxScore = pacingScore === null ? 82 : 102;
  const totalScore = Math.round(scored.reduce((a,b)=>a+b,0) / maxScore * 100);
  const findings = [];
  const add = (severity, code, message, evidence = null) => findings.push({severity,code,message,evidence});
  if (!hookSignals.length) add('review','opening-hook','The opening three shots contain no configured curiosity/tension cue. Review whether the first seconds establish a clear question, threat, surprise or goal.',{firstShotCount:first.length});
  if (firstSizeVariety < 2 && first.length >= 2) add('review','opening-coverage','The opening uses fewer than two shot sizes. Consider an establishing-to-subject-to-detail progression when it serves the story.',{shotSizes:first.filter(is3d).map(cameraSize)});
  if (sizes.length < 3) add('review','shot-size-variety','Fewer than three shot sizes appear across the episode.',{shotSizes:sizes});
  if (moves.length < 3) add('review','camera-move-variety','Camera movement vocabulary is narrow; verify that static or repeated moves are intentional.',{cameraMoves:moves});
  if (repeatedSizeRuns.length) add('review','repeated-shot-size','Long runs of identical shot sizes may feel visually repetitive.',{runs:repeatedSizeRuns});
  if (sets.length < 2 && shots.length >= 6) add('review','world-variety','The episode uses fewer than two registered environments.',{environments:sets});
  if (!props.length && !overlayTypes.length) add('info','visual-information','No authored props or overlays were detected; add visual information only where it clarifies the story.');
  if (!storySignals.length) add('review','story-progression','Few configured progression cues were detected in narration. Confirm that the plot has visible cause-and-effect escalation.',{terms:storySignals});
  if (!durationKnown) add('info','timing-unavailable','Timing metadata was not supplied or did not match the shot count; duration-based pacing checks were skipped.');
  if (durationKnown && firstDuration > 18) add('review','opening-duration','The first three shots exceed 18 seconds combined; check whether the opening reaches its first meaningful beat quickly.',{seconds:Number(firstDuration.toFixed(2))});

  return {
    tool:'ODDCHASER Retention & Cinematic Variety Director',
    version:'1.0.0',
    episode:episode.slug || null,
    shotCount:shots.length,
    threeDShotCount:threeD.length,
    score:{value:totalScore,scale:100,interpretation:'deterministic editorial heuristic; not a view-count or audience-retention prediction'},
    dimensions:{
      openingHook:{score:hookScore,max:25,signals:hookSignals,openingActorCount:firstActorCount,openingCrowdCount:firstCrowdCount,openingShotSizeVariety:firstSizeVariety,openingDurationSeconds:firstDuration},
      visualVariety:{score:varietyScore,max:25,shotSizes:sizes,cameraMoves:moves,repeatedShotSizeRuns:repeatedSizeRuns},
      worldBuilding:{score:worldScore,max:22,environments:sets,palettes,propTypes:props,overlayTypes,crowdShots:threeD.filter(s=>(s.crowd?.count||0)>0).length},
      pacing:{score:pacingScore,max:20,durationKnown,totalSeconds:durationKnown?Number(durations.reduce((a,b)=>a+b,0).toFixed(2)):null},
      storyProgression:{score:storyScore,max:10,signals:storySignals},
    },
    summary:{reviewNotes:findings.filter(f=>f.severity==='review').length,informational:findings.filter(f=>f.severity==='info').length,requiresHumanReview:true},
    findings,
  };
}
