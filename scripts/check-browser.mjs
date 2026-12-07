import { execFileSync } from 'node:child_process';
import { findChrome } from './lib/headless-chrome.mjs';

// Fail before launching the test suite, including an invalid or non-executable override.
const chrome = findChrome();
console.log(execFileSync(chrome, ['--version'], { encoding: 'utf8', timeout: 10_000 }).trim());
