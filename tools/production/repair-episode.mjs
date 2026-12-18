#!/usr/bin/env node
/** Conservative structural repair. Never guesses unknown story semantics or swaps content. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function repairEpisode(input, { library, presets } = {}) {
  const episode = structuredClone(input);
  const errors = [], repairs = [], blockers = [];
  const envs = new Map((library?.environments || []).map(e => [e.id,e]));
  const envPresets = new Map((presets?.environments || []).map(e => [e.id,e]));
  const casts = new Set(library?.characters?.castIds || []);
  const props = new Set(library?.props || []);
  const shots = new Set(library?.camera?.shotSizes || []);
  const moves = new Set(library?.camera?.moves || []);
  if (!Array.isArray(episode.shots) || !episode.shots.length) return { episode, repairs, blockers:['episode.shots must be a non-empty array'], errors };
  if (Number(episode.fps) !== 60) { episode.fps = 60; repairs.push('Set episode.fps to 60'); }
  if (!episode.voice || typeof episode.voice !== 'object') episode.voice = {};
  if (typeof episode.voice.id !== 'string' || !episode.voice.id.trim()) {
    episode.voice.id = 'original-user-supplied-master-audio';
    repairs.push('Added a non-service master-audio voice ID; no audio was generated or modified');
  }
  episode.shots.forEach((shot,i) => {
    const label = `shot ${i+1}`;
    if (!shot || typeof shot !== 'object' || Array.isArray(shot)) { blockers.push(`${label}: not an object; manual content repair required`); return; }
    const setId = shot.set;
    if (setId && !envs.has(setId)) blockers.push(`${label}: unknown environment "${setId}"; no replacement guessed`);
    else if (setId && shot.time && !envPresets.get(setId)?.supportedPalettes?.includes(shot.time)) {
      const fallback = envPresets.get(setId)?.defaultPalette;
      if (fallback) { const old=shot.time; shot.time=fallback; repairs.push(`${label}: palette ${old} -> registered default ${fallback} for ${setId}`); }
    }
    for (const actor of shot.actors || []) {
      if (!casts.has(actor.id)) blockers.push(`${label}: unknown cast ID "${actor.id}"; no replacement guessed`);
    }
    for (const prop of shot.props || []) if (!props.has(prop.type)) blockers.push(`${label}: unknown prop ID "${prop.type}"; no replacement guessed`);
    if (shot.camera && typeof shot.camera === 'object') {
      if (shot.camera.shot && !shots.has(shot.camera.shot)) { const old=shot.camera.shot; shot.camera.shot='medium'; repairs.push(`${label}: camera shot ${old} -> medium`); }
      const explicitCamera = Boolean(shot.camera.path?.length || (shot.camera.pos && shot.camera.look) || shot.camera.to);
      if (shot.camera.move === 'auto' && explicitCamera) { shot.camera.move='static'; repairs.push(`${label}: auto camera with explicit placement/path -> static`); }
      else if (shot.camera.move && !moves.has(shot.camera.move)) { const old=shot.camera.move; shot.camera.move=explicitCamera?'static':'auto'; repairs.push(`${label}: camera move ${old} -> ${shot.camera.move}`); }
      else if (!shot.camera.move) { shot.camera.move=explicitCamera?'static':'auto'; repairs.push(`${label}: missing camera move -> ${shot.camera.move}`); }
    }
  });
  if (episode.music && Array.isArray(episode.music)) {
    for (const cue of episode.music) if (!Number.isInteger(cue.shot) || cue.shot<0 || cue.shot>=episode.shots.length) blockers.push(`music cue references invalid shot index ${cue.shot}`);
  }
  return { episode, repairs, blockers, errors };
}

async function main() {
  const slug=process.argv[2];
  if(!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Usage: node tools/production/repair-episode.mjs <episode-slug>');
  const dir=path.join(ROOT,'public','episodes',slug), file=path.join(dir,'episode.json');
  if(!fs.existsSync(file)) throw new Error(`Episode file not found: public/episodes/${slug}/episode.json`);
  const library=JSON.parse(fs.readFileSync(path.join(ROOT,'data/engine/universal-library.json'),'utf8'));
  const presets=JSON.parse(fs.readFileSync(path.join(ROOT,'data/engine/environment-presets.json'),'utf8'));
  const original=JSON.parse(fs.readFileSync(file,'utf8'));
  const result=repairEpisode(original,{library,presets});
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  const backupDir=path.join(ROOT,'out','backups',slug); fs.mkdirSync(backupDir,{recursive:true});
  const backup=path.join(backupDir,`episode.json.${stamp}.bak`);
  const reportPath=path.join(ROOT,'out',`repair-report-${slug}.json`); fs.mkdirSync(path.dirname(reportPath),{recursive:true});
  const report={slug,status:result.blockers.length?'PARTIAL_BLOCKED':result.repairs.length?'REPAIRED':'NO_CHANGES',repairs:result.repairs,blockers:result.blockers,backup:result.repairs.length?path.relative(ROOT,backup).replace(/\\/g,'/'):null,episode:path.relative(ROOT,file).replace(/\\/g,'/')};
  if(result.repairs.length){ fs.copyFileSync(file,backup); const temp=`${file}.repair-tmp`; fs.writeFileSync(temp,JSON.stringify(result.episode,null,2)+'\n'); JSON.parse(fs.readFileSync(temp,'utf8')); fs.renameSync(temp,file); }
  fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({...report,report:path.relative(ROOT,reportPath)},null,2));
  if(result.blockers.length) process.exitCode=2;
}
if (process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) main().catch(err=>{console.error(err.stack||err.message);process.exit(1);});
