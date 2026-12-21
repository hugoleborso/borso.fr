// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS, refuse } from '../check.core.ts';

const RULE = 'mockup-before-new-screen';
const ROUTES = 'apps/*/site/src/routes/*';
const TEST_FILE = /\.test\.tsx?$/u;
const SPECS = 'docs/features/*/*/spec/spec.md';
const MOCKUP_LINK = /claude\.ai\/(code\/)?artifact\/|\]\([^)\s]+\.html\)/u;

function listAddedFiles(world: HookWorld, pathspec: string): string[] {
  const git = (...args: string[]) =>
    world.run('git', ['-C', world.projectDirectory, ...args, '--', pathspec]).stdout;
  const added = `${git('diff', '--name-only', '--diff-filter=A', 'origin/main')}${git('ls-files', '--others', '--exclude-standard')}`;
  return added.split('\n').filter((path) => path !== '');
}

export const mockupBeforeNewScreen: Check = {
  name: RULE,
  tools: /^(Bash|Write|Edit|MultiEdit)$/u,
  run: (_input, world) => {
    const screen = listAddedFiles(world, ROUTES).find((path) => !TEST_FILE.test(path));
    if (screen === undefined) return PASS;
    const hasMockup = listAddedFiles(world, SPECS).some((spec) =>
      MOCKUP_LINK.test(String(world.readText(`${world.projectDirectory}/${spec}`))),
    );
    if (hasMockup) return PASS;
    return refuse(RULE, `${screen} adds a screen the operator has not seen as a mockup`, [
      'A new screen starts from a mockup the operator chose. A change inside an existing screen needs none.',
      "Draw it as a Design artifact, show it, and link it from the branch's spec.md before the screen's code.",
    ]);
  },
};
