// @FollowsBlueprint utils-pure-module
import { type Check, PASS } from '../check.core.ts';
import { SCROLL_SCAN } from '../../screens/scroll-scan-script.ts';
import { listBrowserFlagsBeforeScreenshots } from './screenshot-page-health.core.ts';

const BROWSER = 'agent-browser';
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
