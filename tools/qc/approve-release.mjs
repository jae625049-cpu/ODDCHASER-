#!/usr/bin/env node
/** Strict human-attestation gate for promotion of a review candidate to a final artifact. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] || 'release-candidate');
const confirmation = process.argv[3] || '';
const runId = process.argv[4] || 'not-recorded';
const reviewer = process.argv[5] || 'not-recorded';
const slug = process.argv[6];
if (!slug) throw new Error('Provide an episode slug as the final argument.');
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Episode slug must use lowercase letters, digits and single hyphens only.');
const expected = 'I_WATCHED_THE_FULL_VIDEO_AND_APPROVE_RELEASE';
if (!/^\d+$/.test(runId)) throw new Error('Source workflow run ID must be numeric.');
if (confirmation !== expected) {
  console.error(`Approval blocked. The confirmation input must exactly equal: ${expected}`);
  process.exit(2);
}
const required = [
  `${slug}.mp4`, `${slug}.render-info.json`, `${slug}.qc.json`,
  `${slug}.full-frame-visual-qc.json`, `${slug}.visual-signal.json`,
  'episode.json', 'timing.json', 'mix-qc.json',
  'post-render-review/contact-sheet-index.json',
];
for (const file of required) if (!fs.existsSync(path.join(dir, file))) throw new Error(`Missing release evidence: ${file}`);
const videoPath = path.join(dir, `${slug}.mp4`);
if (fs.statSync(videoPath).size < 100_000) throw new Error('Final MP4 is unexpectedly small; release blocked.');
const qcPath = path.join(dir, `${slug}.qc.json`);
const qc = JSON.parse(fs.readFileSync(qcPath, 'utf8'));
const render = JSON.parse(fs.readFileSync(path.join(dir, `${slug}.render-info.json`), 'utf8'));
const frameQc = JSON.parse(fs.readFileSync(path.join(dir, `${slug}.full-frame-visual-qc.json`), 'utf8'));
if (render.status !== 'VERIFIED') throw new Error(`Render status must be VERIFIED, got ${render.status}`);
if (frameQc.status !== 'PASS') throw new Error(`Full-frame QC must be PASS, got ${frameQc.status}`);
if (qc.summary?.errors !== 0) throw new Error(`Release blocked: Master QC errors=${qc.summary?.errors ?? 'unknown'}`);
if (qc.summary?.warnings !== 0) throw new Error(`Release blocked: Master QC warnings=${qc.summary?.warnings ?? 'unknown'}. Resolve or document/fix warnings before release.`);
const index = JSON.parse(fs.readFileSync(path.join(dir, 'post-render-review/contact-sheet-index.json'), 'utf8'));
if (!Array.isArray(index.sheets) || index.sheets.length === 0) throw new Error('No visual review contact sheets were packaged.');
for (const sheet of index.sheets) if (!fs.existsSync(path.join(dir, 'post-render-review', sheet.file))) throw new Error(`Missing contact sheet ${sheet.file}`);
const sha256 = crypto.createHash('sha256').update(fs.readFileSync(videoPath)).digest('hex');
qc.humanReviewApproved = true;
qc.summary.requiresHumanReview = false;
qc.summary.releaseReady = true;
qc.releaseApproval = {
  status: 'HUMAN_REVIEW_APPROVED',
  confirmation,
  sourceWorkflowRunId: runId,
  reviewer,
  approvedAtUtc: new Date().toISOString(),
  mp4Sha256: sha256,
  statement: 'The reviewer attests that the complete video was watched with audio and the visual review contact sheets/QC reports were inspected.',
};
fs.writeFileSync(qcPath, JSON.stringify(qc, null, 2) + '\n');
fs.writeFileSync(path.join(dir, 'RELEASE_APPROVED.txt'), [
  'ODDCHASER RELEASE APPROVED',
  `Approved at UTC: ${qc.releaseApproval.approvedAtUtc}`,
  `Source workflow run: ${runId}`,
  `Reviewer: ${reviewer}`,
  `MP4 SHA-256: ${sha256}`,
  'Human review attestation was supplied through the protected manual workflow input.',
].join('\n') + '\n');
console.log(`RELEASE APPROVED | ${sha256}`);
