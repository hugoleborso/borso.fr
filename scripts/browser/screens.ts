import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SCREENS, SCROLL_SCAN } from '../hooks/checks/screen-fits.core';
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
const HIDDEN_CONTROLS = `(() => {
  const isInList = (element) => element !== null && element !== document.body && ((element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)) || isInList(element.parentElement));
  return [...document.querySelectorAll('a[href],button,input,select,textarea')].filter((control) => control.checkVisibility({ visibilityProperty: true }) && control.closest('[aria-hidden=true]') === null && !isInList(control.parentElement)).flatMap((control) => {
    const { left, right, top, bottom, width, height } = control.getBoundingClientRect();
    if (width < 8 || height < 8) return [];
    const style = getComputedStyle(control);
    const curveOf = (corner) => {
      const radii = style['border' + corner + 'Radius'].split(' ');
      return [[width, radii[0]], [height, radii.at(-1)]].map(([side, radius]) => (radius.endsWith('%') ? side / 100 : 1) * parseFloat(radius) || 1);
    };
    const [topLeft, topRight, bottomLeft, bottomRight] = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map(curveOf);
    const shrink = Math.min(1, width / (topLeft[0] + topRight[0]), width / (bottomLeft[0] + bottomRight[0]), height / (topLeft[1] + bottomLeft[1]), height / (topRight[1] + bottomRight[1]));
    const isOutsideTheCurve = (x, y) => [[topLeft, x - left, y - top], [topRight, right - x, y - top], [bottomLeft, x - left, bottom - y], [bottomRight, right - x, bottom - y]].some(([curve, fromSide, fromEdge]) => {
      const intoX = 1 - fromSide / (curve[0] * shrink);
      const intoY = 1 - fromEdge / (curve[1] * shrink);
      return intoX > 0 && intoY > 0 && Math.hypot(intoX, intoY) > 0.95;
    });
    const points = [left + 3, left + width / 4, left + width / 2, right - width / 4, right - 3].flatMap((x) => [top + 3, top + height / 2, bottom - 3].map((y) => [x, y]));
    const isHidden = points.filter(([x, y]) => !isOutsideTheCurve(x, y)).some(([x, y]) => {
      const hit = document.elementFromPoint(x, y);
      if (hit === null) return true;
      const modal = hit.closest('dialog:modal');
      return !(control.contains(hit) || hit.contains(control) || hit.closest('label') || (modal !== null && !modal.contains(control)));
    });
    return isHidden ? ['"' + (control.getAttribute('aria-label') || control.textContent || control.name).trim().slice(0, 40) + '" is partly hidden, ' + Math.round(top) + ' to ' + Math.round(bottom) + ' px'] : [];
  }).join(', ');
})()`;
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
