// @FollowsBlueprint utils-pure-module
import { type Check, PASS } from '../check.core.ts';
import { listBrowserFlagsBeforeScreenshots } from './screenshot-page-health.core.ts';

const BROWSER = 'agent-browser';
export const SCREENS = [
  { width: 375, height: 553, fits: true },
  { width: 390, height: 650, fits: true },
  { width: 412, height: 720, fits: true },
  { width: 1280, height: 720, fits: true },
  { width: 320, height: 568, fits: false },
  { width: 667, height: 375, fits: false },
];
const FITTING = SCREENS.filter(({ fits }) => fits);
const LEAST_WIDTH = Math.min(...FITTING.map(({ width }) => width));
const LEAST_HEIGHT = Math.min(...FITTING.map(({ height }) => height));

export const SCROLL_SCAN = `(() => {
  if (innerWidth < ${String(LEAST_WIDTH)} || innerHeight < ${String(LEAST_HEIGHT)}) return 'not judged, a window under ${String(LEAST_WIDTH)}x${String(LEAST_HEIGHT)} may scroll';
  const LISTS = 'ul,ol,tbody,[role=list],[role=listbox],[role=feed],[role=grid],[role=table]';
  const ROOT = document.scrollingElement;
  const scrolls = (value) => value === 'auto' || value === 'scroll';
  const isScroller = (element) => {
    const style = getComputedStyle(element);
    return scrolls(style.overflowY) || scrolls(style.overflowX);
  };
  const nearestScroller = (element) => {
    for (let parent = element.parentElement; parent; parent = parent.parentElement)
      if (parent === ROOT || (parent !== document.body && isScroller(parent))) return parent;
    return ROOT;
  };
  const isLocked = (axis) => [ROOT, document.body].some((element) => /hidden|clip/.test(getComputedStyle(element)['overflow' + axis]));
  const AXES = [
    { name: 'down', key: 'Y', content: 'scrollHeight', view: 'clientHeight', start: 'top', end: 'bottom', length: 'height' },
    { name: 'sideways', key: 'X', content: 'scrollWidth', view: 'clientWidth', start: 'left', end: 'right', length: 'width' },
  ];
  const measureRows = (list, axis) => {
    const rowsOf = (row) => (getComputedStyle(row).display === 'contents' ? [...row.children].flatMap(rowsOf) : [row]);
    const boxes = [...list.children].flatMap(rowsOf).map((row) => row.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0);
    if ([...list.children].some((row) => Number(row.getAttribute('aria-setsize')) > list.children.length)) return list.getBoundingClientRect()[axis.length];
    return boxes.length < 2 ? 0 : Math.max(...boxes.map((box) => box[axis.end])) - Math.min(...boxes.map((box) => box[axis.start]));
  };
  const measureInPage = (list, axis) => Math.min(measureRows(list, axis), isScroller(list) ? list.getBoundingClientRect()[axis.length] : Infinity);
  const describe = (element) => element === ROOT ? 'the page' : element.tagName.toLowerCase() + ' "' + (element.getAttribute('aria-label') || element.textContent).trim().slice(0, 40) + '"';
  const inspect = (element) => AXES.flatMap((axis) => {
    if (axis.key === 'X' && element.matches('[data-scrolls-sideways]')) return [];
    const content = element[axis.content];
    const view = element[axis.view];
    if (view === 0 || content <= view + 1) return [];
    if (element === ROOT ? isLocked(axis.key) : !scrolls(getComputedStyle(element)['overflow' + axis.key])) return [];
    const lists = element === ROOT && axis.key === 'X' ? [] : [...element.querySelectorAll(LISTS)].filter((list) => nearestScroller(list) === element);
    const rows = Math.max(element.matches(LISTS) ? measureRows(element, axis) : 0, ...lists.map((list) => measureInPage(list, axis)));
    if (content - rows <= view && rows * 2 >= view) return [];
    return [describe(element) + ' scrolls ' + axis.name + ': ' + content + ' px in ' + view + ' px, ' + Math.round(rows) + ' px of it one list'];
  });
  const inner = [...document.body.querySelectorAll('*')].filter((element) => element !== ROOT && !element.matches('textarea,select,[data-text-viewer]') && isScroller(element));
  const findings = [ROOT, ...inner].flatMap(inspect);
  const hidden = Math.max(...[ROOT, document.body].map((element) => element.scrollHeight - element.clientHeight));
  if (findings.length === 0 && isLocked('Y') && hidden > 1) return 'not judged, the page is locked with ' + hidden + ' px under the window';
  return JSON.stringify(findings);
})()`;
const FINDINGS = /^"\[.+\]"$/su;

export const screenFits: Check = {
  name: 'screen-fits',
  tools: /^Bash$/u,
  run(input, world) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const findings = listBrowserFlagsBeforeScreenshots(command)
      .map((flags) => world.run(BROWSER, [...flags, 'eval', SCROLL_SCAN]).stdout.trim())
      .filter((scan) => FINDINGS.test(scan));
    if (findings.length === 0) return PASS;
    return {
      kind: 'context',
      text: `[screen-fits] The screen in that screenshot scrolls, and no single list of like items explains it:

${findings.join('\n')}

No app screen scrolls, on a phone or a desktop, except through one list of the same elements or a dedicated text viewer (docs/standards/05-frontend-architecture.md, *Product invariants*). On an app screen this change adds or touches, the slice is not done and a validation row FAILs: cut text, tighten, or split into tabs until it fits. A list drawn without <ul>, <ol> or <tbody> takes role="list". A long text opened on purpose scrolls in a dedicated viewer that holds only that text, marked data-text-viewer. A page that is not an app screen, such as a report, is not concerned. This scan ran in the window of the screenshot, which may be none of the six screens and can show a scroll no device has: confirm it with pnpm exec tsx scripts/browser/screens.ts <folder> first.`,
    };
  },
};
