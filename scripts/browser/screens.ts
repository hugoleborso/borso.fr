import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SCREENS, SCROLL_SCAN } from '../hooks/checks/screen-fits.core';
import { pause } from './cdp-session';

const SETTLE_MILLISECONDS = 600;
const [folder = '', ...flags] = process.argv.slice(2);
if (folder === '' || folder.startsWith('-')) {
  process.stderr.write(
    'usage: pnpm exec tsx scripts/browser/screens.ts <folder> [agent-browser flags, such as --session <label>]\nShoots the open page on each screen every app covers, and prints what scrolls where it must fit.\n',
  );
  process.exit(2);
}
mkdirSync(resolve(folder), { recursive: true });
const browse = (...args: string[]) =>
  execFileSync('agent-browser', [...flags, ...args], { encoding: 'utf8' }).trim();

for (const { width, height, fits } of SCREENS) {
  const size = `${String(width)}x${String(height)}`;
  browse('set', 'viewport', String(width), String(height));
  await pause(SETTLE_MILLISECONDS);
  browse('screenshot', join(resolve(folder), `${size}.png`));
  const scan = fits
    ? browse('eval', SCROLL_SCAN)
    : 'may scroll: look that every part can be reached';
  process.stdout.write(
    `${size} ${scan === '"[]"' ? 'scrolls nowhere but through one list' : scan}\n`,
  );
}
