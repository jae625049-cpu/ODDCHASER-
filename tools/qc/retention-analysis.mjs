#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { analyzeRetention } from '../production/lib/retention-director.mjs';

const episodePath = process.argv[2];
if (!episodePath) {
  console.error('Usage: node tools/qc/retention-analysis.mjs <episode.json> [timing.json] [report.json]');
  process.exit(2);
}
const timingPath = process.argv[3] && !process.argv[3].endsWith('.report.json')
  ? process.argv[3]
  : path.join(path.dirname(episodePath), 'timing.json');
const reportPath = process.argv[4] || path.join(path.dirname(episodePath), 'retention-analysis.json');
const episode = JSON.parse(fs.readFileSync(episodePath, 'utf8'));
const timing = fs.existsSync(timingPath) ? JSON.parse(fs.readFileSync(timingPath, 'utf8')) : null;
const report = analyzeRetention(episode, timing);
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(`RETENTION ANALYSIS — ${report.score.value}/100 heuristic | ${report.shotCount} shots | ${report.summary.reviewNotes} review notes`);
for (const finding of report.findings) console.log(`${finding.severity.toUpperCase()} [${finding.code}] ${finding.message}`);
console.log(`Report: ${reportPath}`);
