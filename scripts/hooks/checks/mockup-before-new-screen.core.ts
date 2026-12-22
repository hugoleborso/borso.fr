// @FollowsBlueprint utils-pure-module
import { ADDED_SPEC_PATTERN, listBranchAddedFiles } from '../branch-files.core.ts';
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'mockup-before-new-screen';
const ROUTES = 'apps/*/site/src/routes/*';
const TEST_FILE = /\.test\.tsx?$/u;
const MOCKUP_LINK = /claude\.ai\/(code\/)?artifact\/|\]\([^)\s]+\.html\)/u;

export const mockupBeforeNewScreen: Check = {
  name: RULE,
  tools: /^(Bash|Write|Edit|MultiEdit)$/u,
  run: (_input, world) => {
    const screen = listBranchAddedFiles(world, ROUTES).find((path) => !TEST_FILE.test(path));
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
