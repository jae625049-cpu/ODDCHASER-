#!/usr/bin/env node
/** Packages the technically verified render and complete review evidence. */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const slug = process.argv[2];
if (!slug) throw new Error('Provide an episode slug.');
const candidateDir = path.join(root, 'release-candidate');
const files = [
  [`final/${slug}.mp4`, `${slug}.mp4`],
  [`final/${slug}.render-info.json`, `${slug}.render-info.json`],
  [`final/${slug}.qc.json`, `${slug}.qc.json`],
  [`final/${slug}.full-frame-visual-qc.json`, `${slug}.full-frame-visual-qc.json`],
  [`final/${slug}.visual-signal.json`, `${slug}.visual-signal.json`],
  [`public/episodes/${slug}/episode.json`, 'episode.json'],
  [`public/episodes/${slug}/timing.json`, 'timing.json'],
  [`public/episodes/${slug}/mix-qc.json`, 'mix-qc.json'],
  [`public/episodes/${slug}/cinematic-analysis.json`, 'cinematic-analysis.json'],
  [`out/${slug}/asset-integrity.json`, 'asset-integrity.json'],
  [`final/post-render-review/contact-sheet-index.json`, 'post-render-review/contact-sheet-index.json'],
  [`final/post-render-review/visual-signal.json`, 'post-render-review/post-render-visual-signal.json'],
];
const missing = files.filter(([source]) => !fs.existsSync(path.join(root, source)));
if (missing.length) throw new Error(`Cannot package review candidate; missing required evidence:\n${missing.map(([f]) => `- ${f}`).join('\n')}`);
const qc = JSON.parse(fs.readFileSync(path.join(root, `final/${slug}.qc.json`), 'utf8'));
const render = JSON.parse(fs.readFileSync(path.join(root, `final/${slug}.render-info.json`), 'utf8'));
const fullFrame = JSON.parse(fs.readFileSync(path.join(root, `final/${slug}.full-frame-visual-qc.json`), 'utf8'));
if (render.status !== 'VERIFIED') throw new Error(`Render metadata is not VERIFIED: ${render.status}`);
if (fullFrame.status !== 'PASS') throw new Error(`Full-frame QC is not PASS: ${fullFrame.status}`);
if (!qc.summary || qc.summary.errors !== 0) throw new Error(`Master QC has ${qc.summary?.errors ?? 'unknown'} errors.`);
fs.rmSync(candidateDir, { recursive: true, force: true });
for (const [source, destination] of files) {
  const target = path.join(candidateDir, destination);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, source), target);
}
const contactIndex = JSON.parse(fs.readFileSync(path.join(candidateDir, 'post-render-review/contact-sheet-index.json'), 'utf8'));
for (const sheet of contactIndex.sheets || []) {
  const source = path.join(root, 'final/post-render-review', sheet.file);
  if (!fs.existsSync(source)) throw new Error(`Missing review contact sheet: ${sheet.file}`);
  fs.copyFileSync(source, path.join(candidateDir, 'post-render-review', sheet.file));
}
fs.writeFileSync(path.join(candidateDir, 'REVIEW_REQUIRED.txt'), [
  'ODDCHASER — TECHNICAL REVIEW CANDIDATE',
  '',
  'This artifact passed automated technical/render integrity gates, but it is NOT approved for publication.',
  'Watch the entire MP4 with sound, inspect every contact sheet, and review all QC reports.',
  'Only after review, run the separate “ODDCHASER — Approve reviewed episode” workflow.',
  'Any reported warning or visual/audio defect must be resolved before approval.',
  '',
  `Episode: ${slug}`,
  `Duration: ${render.videoDurationSeconds}s`,
  `Frames: ${render.frames}`,
  `Render fingerprint: ${render.engineSha256}`,
].join('\n') + '\n');
console.log(`REVIEW CANDIDATE READY: ${candidateDir}`);
console.log(`QC errors=${qc.summary.errors}; warnings=${qc.summary.warnings}; human review required=${qc.summary.requiresHumanReview}`);
