// @FollowsBlueprint utils-pure-module
import {
  measureScrolling,
  type ScrollMeasure,
} from '../../../packages/shared/interface/scroll-measure.core.ts';
import { listScrollFaults } from '../../../packages/shared/interface/scroll-verdict.core.ts';
import { type Check, PASS } from '../check.core.ts';
import { listBrowserFlagsBeforeScreenshots } from './screenshot-page-health.core.ts';

const BROWSER = 'agent-browser';
const SCROLL_SCAN = `(() => JSON.stringify((${measureScrolling.toString()})(window)))()`;
const MEASURES = /^"\[.*\]"$/su;

function listFaults(scan: string): readonly string[] {
  if (!MEASURES.test(scan)) return [];
  const measures: readonly ScrollMeasure[] = JSON.parse(JSON.parse(scan));
  return listScrollFaults(measures, false);
}

export const screenFits: Check = {
  name: 'screen-fits',
  tools: /^Bash$/u,
  run(input, world) {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const findings = listBrowserFlagsBeforeScreenshots(command)
      .map((flags) => world.run(BROWSER, [...flags, 'eval', SCROLL_SCAN]).stdout.trim())
      .flatMap(listFaults);
    if (findings.length === 0) return PASS;
    return {
      kind: 'context',
      text: `[screen-fits] The screen in that screenshot scrolls, and no single list of like items explains it:

${findings.join('\n')}

No app screen scrolls, on a phone or a desktop, except through one list of the same elements or a dedicated text viewer (docs/standards/05-frontend-architecture.md, *Product invariants*). On an app screen this change adds or touches, the slice is not done and a validation row FAILs: cut text, tighten, or split into tabs until it fits. A list drawn without <ul>, <ol> or <tbody> takes role="list". A list scrolls in ScrollList and a long text opened on purpose in TextViewer, the components that carry data-scrolls; an application not converted yet marks its viewer data-text-viewer. A page that is not an app screen, such as a report, is not concerned.`,
    };
  },
};
