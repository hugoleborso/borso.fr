// @FollowsBlueprint utils-pure-module
import { ADDED_SPEC_PATTERN, listBranchAddedFiles } from '../branch-files.core.ts';
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'mockup-before-new-screen';
const SITE_COMPONENTS = 'apps/*/site/src/*.tsx';
const SCREEN_FILE = /\/(?:routes|organisms)\/.*(?:Page|Screen)\.tsx$/u;
const MOCKUP_LINK = /claude\.ai\/(code\/)?artifact\/|\]\([^)\s]+\.html\)/u;

export const mockupBeforeNewScreen: Check = {
  name: RULE,
  tools: /^(Bash|Write|Edit|MultiEdit)$/u,
  run: (input, world) => {
    const call = JSON.stringify(input.tool_input);
    const screen = listBranchAddedFiles(world, SITE_COMPONENTS).find(
      (path) => SCREEN_FILE.test(path) && call.includes(path.slice(path.lastIndexOf('/') + 1)),
    );
    if (screen === undefined) return PASS;
    const hasMockup = listBranchAddedFiles(world, ADDED_SPEC_PATTERN).some((spec) =>
      MOCKUP_LINK.test(String(world.readText(`${world.projectDirectory}/${spec}`))),
    );
    if (hasMockup) return PASS;
    return refuse(RULE, `${screen} adds a screen the operator has not seen as a mockup`, [
      'A new screen starts from a mockup the operator chose. A change inside an existing screen needs none.',
      "Draw it as a Design artifact, show it, and link it from the branch's spec.md before the screen's code.",
    ]);
  },
};
