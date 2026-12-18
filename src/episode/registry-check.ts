// Node-runnable entry point (bundled by tools/qc/node-harness.mjs): runs the same registry validator that
// Episode calculateMetadata runs in the browser, plus the engine self-tests, without Chromium.
export { validate } from './validate';
export { runSelfTests } from './selftest';
