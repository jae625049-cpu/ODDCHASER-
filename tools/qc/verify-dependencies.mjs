#!/usr/bin/env node
// Verifies that directly imported runtime/dev packages are explicit and lockfile-pinned.
// Add --installed in CI after npm ci to verify the actual installed package versions.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const packageJsonPath = path.join(root, 'package.json');
const lockPath = path.join(root, 'package-lock.json');
const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
const lockRoot = lock.packages?.[''];
const errors = [];
const expectedRuntime = {
  '@remotion/bundler': '4.0.550',
  '@remotion/renderer': '4.0.550',
  '@remotion/cli': '4.0.550',
  '@remotion/media-utils': '4.0.550',
  '@remotion/three': '4.0.550',
  'remotion': '4.0.550',
};
const expectedDev = {
  '@types/node': '26.6.5',
  '@types/react': '19.2.2',
  '@types/three': '0.180.0',
  'typescript': '5.9.3',
};

for (const [name, version] of Object.entries(expectedRuntime)) {
  if (pkg.dependencies?.[name] !== version) errors.push(`${name} must be an explicit dependency pinned to ${version}`);
  if (lockRoot?.dependencies?.[name] !== version) errors.push(`package-lock root dependency ${name} must be ${version}`);
  if (lock.packages?.[`node_modules/${name}`]?.version !== version) errors.push(`package-lock package ${name} must resolve to ${version}`);
}
for (const [name, version] of Object.entries(expectedDev)) {
  if (pkg.devDependencies?.[name] !== version) errors.push(`${name} must be an explicit devDependency pinned to ${version}`);
  if (lockRoot?.devDependencies?.[name] !== version) errors.push(`package-lock root devDependency ${name} must be ${version}`);
  if (lock.packages?.[`node_modules/${name}`]?.version !== version) errors.push(`package-lock package ${name} must resolve to ${version}`);
}

if (lock.lockfileVersion !== 3) errors.push(`Expected npm lockfileVersion 3, got ${lock.lockfileVersion}`);

if (process.argv.includes('--installed')) {
  const checks = { ...expectedRuntime, ...expectedDev };
  for (const [name, expected] of Object.entries(checks)) {
    const installedPackageJson = path.join(root, 'node_modules', ...name.split('/'), 'package.json');
    try {
      const installed = JSON.parse(fs.readFileSync(installedPackageJson, 'utf8')).version;
      if (installed !== expected) errors.push(`${name} installed version ${installed}; expected ${expected}`);
    } catch (error) {
      errors.push(`${name} is not installed (${error.code || error.message})`);
    }
  }
}

if (errors.length) {
  console.error('DEPENDENCY VERIFICATION FAILED');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(JSON.stringify({
  status: 'PASS',
  mode: process.argv.includes('--installed') ? 'manifest-lock-and-installed' : 'manifest-and-lock',
  runtime: expectedRuntime,
  development: expectedDev,
}, null, 2));
