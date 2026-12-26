// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS } from '../check.core.ts';
import { listShellCalls } from '../shell-command.core.ts';

const BROWSER = 'agent-browser';
const SCREENSHOT = 'screenshot';
const PAGE_ERROR_MARK = '✗';
const IMAGE_SCAN = `(async () => {
  if (location.href === 'about:blank') return JSON.stringify(['the tab in front is blank, see agent-browser tab']);
  const tags = [...document.querySelectorAll('img')].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src.slice(0, 120));
  const sources = new Set([...document.querySelectorAll('image')].map((image) => image.getAttribute('href') || image.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '').filter((source) => source !== ''));
  const decodes = await Promise.all([...sources].map((source) => Object.assign(new Image(), { src: source }).decode().then(() => [], () => [source.slice(0, 120)])));
  const isClearOver = (element, control) => {
    if (element.contains(control)) return true;
    const { backgroundColor, backgroundImage, position } = getComputedStyle(element);
    return !/fixed|sticky/.test(position) && backgroundColor === 'rgba(0, 0, 0, 0)' && backgroundImage === 'none' && isClearOver(element.parentElement, control);
  };
  const covered = [...document.querySelectorAll('a[href],button')].flatMap((control) => {
    const box = control.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (hit === null || control.contains(hit) || hit.contains(control) || hit.closest('a,button,label') || !isClearOver(hit, control)) return [];
    if (hit.getBoundingClientRect().height >= innerHeight || !control.checkVisibility({ visibilityProperty: true })) return [];
    return ['nobody can tap "' + (control.getAttribute('aria-label') || control.textContent).trim().slice(0, 40) + '", under an invisible ' + hit.tagName.toLowerCase()];
  });
  return JSON.stringify([...tags, ...decodes.flat(), ...covered]);
})()`;
const NO_BROKEN_IMAGE = '"[]"';
const SCAN_RESULT = /^"\[.*\]"$/su;

export function listBrowserFlagsBeforeScreenshots(command: string): string[][] {
  return listShellCalls(command).flatMap(({ name, words }) => {
    const values = words.map(({ value }) => value);
    const subcommand = values.indexOf(SCREENSHOT);
    return name === BROWSER && subcommand >= 0 ? [values.slice(0, subcommand)] : [];
  });
}

function readPageHealth(flags: readonly string[], world: HookWorld): string[] {
  const scan = world.run(BROWSER, [...flags, 'eval', IMAGE_SCAN]).stdout.trim();
  const errors = world.run(BROWSER, [...flags, 'errors']).stdout.split('\n');
  world.run(BROWSER, [...flags, 'errors', '--clear']);
  const thrown = errors.filter((line) => line.startsWith(PAGE_ERROR_MARK));
  const isScanBroken = SCAN_RESULT.test(scan) && scan !== NO_BROKEN_IMAGE;
  return [...(isScanBroken ? [`The page holds: ${scan}`] : []), ...thrown];
}

export const screenshotPageHealth: Check = {
  name: 'screenshot-page-health',
  tools: /^Bash$/u,
  run(input, world) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const problems = listBrowserFlagsBeforeScreenshots(command).flatMap((flags) =>
      readPageHealth(flags, world),
    );
    if (problems.length === 0) return PASS;
    return {
      kind: 'context',
      text: `[page-health] The page in that screenshot is broken, whatever the picture shows. A validation row this screenshot evidences FAILs, and an implementation slice is not done:

${problems.join('\n')}`,
    };
  },
};
