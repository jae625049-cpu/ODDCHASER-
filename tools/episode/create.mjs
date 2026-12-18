#!/usr/bin/env node
// Create an empty episode workspace. No story, narration, characters, or media are bundled.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url));
const slug = process.argv[2];
if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error('Usage: npm run episode:new -- <lowercase-episode-slug>');
  process.exit(2);
}
const dir = path.join(root, 'public', 'episodes', slug);
const assets = path.join(root, 'assets', slug);
if (fs.existsSync(dir) || fs.existsSync(assets)) throw new Error(`Episode workspace already exists: ${slug}`);
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(assets, { recursive: true });
fs.copyFileSync(path.join(root, 'templates/episode/timing.template.json'), path.join(dir, 'timing.json'));
fs.writeFileSync(path.join(assets, 'INPUTS.txt'), 'Place this episode’s original narration MP3 here as voiceover.mp3 and its subtitle file here as subtitles.srt. No episode content is bundled with the engine.\n');
console.log(JSON.stringify({ status: 'EMPTY_EPISODE_WORKSPACE_CREATED', slug, episodeTemplate: path.relative(root, 'templates/episode/episode.template.json'), timing: path.relative(root, path.join(dir, 'timing.json')), assets: path.relative(root, assets), next: `node tools/production/auto-director.mjs ${slug} assets/${slug}/subtitles.srt --title "Your episode title"` }, null, 2));
