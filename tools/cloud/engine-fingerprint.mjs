#!/usr/bin/env node
// Stable fingerprint of all render-affecting project inputs. Excludes generated QC/mix/output files.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function computeEngineFingerprint(root = process.cwd(), slug, voiceoverPath = `assets/${slug}/voiceover.mp3`, subtitlePath = `assets/${slug}/subtitles.srt`) {
  const hash = crypto.createHash('sha256');
  const files = new Set();
  const ignoredDirs = new Set(['node_modules', '.git', 'out', 'final', '.cache', '__pycache__']);
  const ignoredFiles = new Set(['master-qc.json', 'cinematic-analysis.json', 'mix.wav', 'mix.flac', 'mix-qc.json']);
  const addTree = dir => {
    const absolute = path.join(root, dir);
    if (!fs.existsSync(absolute)) return;
    const walk = current => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const file = path.join(current, entry.name);
        if (entry.isDirectory()) {
          if (!ignoredDirs.has(entry.name)) walk(file);
        } else if (entry.isFile() && !ignoredFiles.has(entry.name) && !entry.name.endsWith('.pyc')) files.add(file);
      }
    };
    walk(absolute);
  };
  for (const dir of ['src', 'tools', 'public', 'assets']) addTree(dir);
  for (const file of [
    'package.json', 'package-lock.json', 'remotion.config.ts', 'tsconfig.json',
    `public/episodes/${slug}/episode.json`, `public/episodes/${slug}/timing.json`,
    voiceoverPath, subtitlePath,
  ]) {
    const absolute = path.join(root, file);
    if (fs.existsSync(absolute)) files.add(absolute);
  }
  const sorted = [...files].sort((a, b) => path.relative(root, a).localeCompare(path.relative(root, b)));
  for (const file of sorted) {
    const relative = path.relative(root, file).split(path.sep).join('/');
    hash.update(relative).update('\0');
    hash.update(fs.readFileSync(file)).update('\0');
  }
  return hash.digest('hex');
}

if (process.argv[1]?.endsWith('engine-fingerprint.mjs')) {
  const slug = process.argv[2];
  if (!slug) throw new Error('Usage: node tools/cloud/engine-fingerprint.mjs <episode-slug>');
  const voiceoverPath = process.argv[3] || `assets/${slug}/voiceover.mp3`;
  const subtitlePath = process.argv[4] || `assets/${slug}/subtitles.srt`;
  console.log(computeEngineFingerprint(process.cwd(), slug, voiceoverPath, subtitlePath));
}
