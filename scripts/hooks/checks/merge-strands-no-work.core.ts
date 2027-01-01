// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS, refuse, type Verdict } from '../check.core.ts';
import { locatePullRequestCall, ON_PULL_REQUEST_CALLS } from '../pull-request-call.core.ts';
import { selectStartDirectory } from '../worked-checkout.core.ts';

const RULE = 'merge-strands-no-work';

function readOutputLines(world: HookWorld, args: readonly string[]): string[] | null {
  const result = world.run('git', args);
  if (result.status !== 0) return null;
  const output = result.stdout.replace(/\n+$/u, '');
  return output === '' ? [] : output.split('\n');
}

function locateCheckout(world: HookWorld, directory: string): string | null {
  const root = world.run('git', ['-C', directory, 'rev-parse', '--show-toplevel']);
  return root.status === 0 ? root.stdout.replace(/\n+$/u, '') : null;
}

function listStrandedWork(world: HookWorld, root: string): string[] {
  const tracked = readOutputLines(world, [
    '-C',
    root,
    'status',
    '--porcelain',
    '--untracked-files=no',
  ]);
  const stashed = readOutputLines(world, ['-C', root, 'stash', 'list']);
  if (tracked === null || stashed === null) return [];
  return [
    ...tracked.map((line) => `  changed: ${line}`),
    ...stashed.map((line) => `  stashed: ${line}`),
  ];
}

export const mergeStrandsNoWork: Check = {
  name: RULE,
  ...ON_PULL_REQUEST_CALLS,
  run(input, world): Verdict {
    const located = locatePullRequestCall(input, world);
    if (located?.call.kind !== 'merge') return PASS;
    const folders = [selectStartDirectory(input, world), located.directory];
    const roots = [...new Set(folders)].map((folder) => locateCheckout(world, folder));
    const stranded = [...new Set(roots)].flatMap((root) =>
      root === null ? [] : listStrandedWork(world, root),
    );
    if (stranded.length === 0) return PASS;
    return refuse(RULE, 'merged with uncommitted or stashed work in the container', [
      'this container holds work no branch has, and it is reclaimed after the merge:',
      ...new Set(stranded),
      "If it belongs to this pull request, commit it and push it to the pull request's branch.",
      'If it is for later, push it to a branch of its own, for example:',
      "  git stash branch claude/<slug>-wip && git commit -am 'wip' && git push -u origin claude/<slug>-wip",
      'The operator asks for that push here, so a session told to push to one branch only makes it too.',
      'A patch file in the scratchpad is not a way out: it is reclaimed with the container.',
      'Or drop it, with its own confirmation from the operator, then merge.',
    ]);
  },
};
