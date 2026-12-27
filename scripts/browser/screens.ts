import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SCREENS, SCROLL_SCAN } from '../hooks/checks/screen-fits.core';
import { HIDDEN_CONTROLS } from '../screens/hidden-controls-script';
import { LAYOUT_SCAN } from '../screens/layout-scan-script';
import type { LayoutDefect } from '../screens/layout-scan';
import { pause } from './cdp-session';

const SETTLE_MILLISECONDS = 600;
const PAGE_LAYOUT = `(() => {
  const probe = document.documentElement.appendChild(document.createElement('i'));
  probe.style.cssText = 'position:fixed;margin:' + ['top', 'right', 'bottom', 'left'].map((side) => 'env(safe-area-inset-' + side + ')').join(' ');
  const insets = getComputedStyle(probe).margin;
  probe.remove();
  return innerWidth + 'x' + innerHeight + ' with insets of ' + insets;
})()`;
const PAGE_FIT = `((root, travel = Math.max(root.scrollHeight - root.clientHeight, root.scrollWidth - root.clientWidth)) => travel === 0 ? 'the page does not scroll' : 'moves ' + travel + ' px, all through one list')(document.scrollingElement)`;
const [folder = '', ...flags] = process.argv.slice(2);
if (folder === '' || folder.startsWith('-')) {
  process.stderr.write(
    'usage: pnpm exec tsx scripts/browser/screens.ts <folder> [agent-browser flags, such as --session <label>]\nShoots the open page on each screen every app covers, and prints what scrolls where it must fit, is cut, covered or squeezed.\n',
  );
  process.exit(2);
}
mkdirSync(resolve(folder), { recursive: true });
const browse = (...args: string[]) =>
  execFileSync('agent-browser', [...flags, ...args], { encoding: 'utf8' }).trim();

const windowBefore = JSON.parse(browse('eval', '[innerWidth, innerHeight].map(String)'));

for (const { width, height, fits } of SCREENS) {
  const size = `${String(width)}x${String(height)}`;
  browse('set', 'viewport', String(width), String(height));
  await pause(SETTLE_MILLISECONDS);
  const layout = browse('eval', PAGE_LAYOUT);
  if (layout !== `"${size} with insets of 0px"`)
    throw new Error(
      `asked for ${size} with no inset, and the page is laid out at ${layout}. Another script changed this browser, and its insets stay after it ends: close the session and open the page again`,
    );
  browse('screenshot', join(resolve(folder), `${size}.png`));
  const scan = fits
    ? browse('eval', SCROLL_SCAN)
    : 'may scroll: look that every part can be reached';
  const fit: string = scan === '"[]"' ? JSON.parse(browse('eval', PAGE_FIT)) : scan;
  const hidden: string = fits ? JSON.parse(browse('eval', HIDDEN_CONTROLS)) : '';
  process.stdout.write(`${size} ${[fit, hidden].filter(Boolean).join('. ')}\n`);
  const misfits: readonly LayoutDefect[] = JSON.parse(
    browse('eval', `(${LAYOUT_SCAN})(${String(fits)})`),
  );
  for (const { kind, element, measure, by } of misfits)
    process.stdout.write(
      `  ${kind}: ${element}, ${measure}${by === undefined ? '' : `, by ${by}`}\n`,
    );
}
browse('set', 'viewport', ...windowBefore);
