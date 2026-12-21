#!/usr/bin/env node
/**
 * Static registry/renderer coverage for the production device library.
 * This test intentionally does not launch Remotion, Chromium, a still render, or an episode render.
 */
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const devices = [
  'tablet','smartwatch','desktopComputer','television','camera','securityCamera','printer','router','gameConsole',
  'microwave','refrigerator','oven','washingMachine','coffeeMachine','blender','toaster','electricKettle',
  'cashRegister','cardTerminal','barcodeScanner','atm','vendingMachine','calculator','projector','speaker',
  'microphone','headphones','patientMonitor','ivStand','defibrillator','digitalScale','thermometer',
  'ticketMachine','parkingMeter','cashCounter','portableRadio','walkieTalkie','fan','airConditioner',
  'vacuumCleaner','drill','toolbox','taximeter'
];
const handheld = ['tablet','smartwatch','camera','microphone','calculator','thermometer','remoteControl','walkieTalkie','cardTerminal','barcodeScanner'];
const validator = read('src/episode/validate.ts');
const propSource = read('src/sets/props.tsx');
const modelSource = read('src/sets/devices.tsx');
const registryMatch = validator.match(/export const PROPS = \[([\s\S]*?)\];/);
if (!registryMatch) throw new Error('Could not read episode prop registry');
const propIds = new Set([...registryMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]));
const worldRenderer = propSource.slice(propSource.indexOf('export const WorldProp'));
const handRenderer = propSource.slice(0, propSource.indexOf('const N ='));
const catalog = JSON.parse(read('data/engine/asset-library.json'));
const catalogIds = new Set(catalog.sceneProps.map(p => p.id));
const errors = [];
for (const id of devices) {
  if (!propIds.has(id)) errors.push('validator registry missing ' + id);
  if (!worldRenderer.includes("case '" + id + "'")) errors.push('WorldProp route missing ' + id);
  if (!modelSource.includes("case '" + id + "'")) errors.push('procedural model builder missing ' + id);
  if (!catalogIds.has(id)) errors.push('asset catalog entry missing ' + id);
  const asset = catalog.sceneProps.find(p => p.id === id);
  if (!asset || asset.runtimeStatus !== 'registered' || asset.renderer !== 'WorldProp') errors.push('asset metadata invalid ' + id);
}
for (const id of handheld) {
  if (!handRenderer.includes("case '" + id + "'")) errors.push('HandProp handheld model missing ' + id);
}
if (!propSource.includes("import { DeviceProp } from './devices';")) errors.push('DeviceProp module is not integrated');
if (errors.length) {
  console.error('DEVICE LIBRARY QC — FAIL');
  for (const error of errors) console.error('FAIL ' + error);
  process.exit(1);
}
console.log('DEVICE LIBRARY QC — PASS');
console.log(devices.length + ' dedicated WorldProp device/appliance builders registered; ' + handheld.length + ' handheld models verified; catalog version ' + catalog.version + '.');
console.log('Static-only check: no preview, still, or episode render was started.');
