// @FollowsBlueprint utils-pure-module
import { type Check, type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { checkFeatureRecords } from '../../pr/feature-records.core.ts';
import { ON_PULL_REQUEST_CALLS, readPullRequestCall } from '../pull-request-call.core.ts';

function readHeadToCompare(input: HookInput, world: HookWorld): string | null {
  const call = readPullRequestCall(input, world);
  return call?.kind === 'create' ? call.head : null;
}

function resolveComparedHead(head: string, world: HookWorld): string {
  if (head === '') return 'HEAD';
  world.run('git', ['fetch', '-q', 'origin', 'main', head]);
  const verified = world.run('git', ['rev-parse', '-q', '--verify', `origin/${head}`]);
  return verified.status === 0 ? `origin/${head}` : 'HEAD';
}

export const apiChangeNeedsValidation: Check = {
  name: 'api-change-needs-validation',
  ...ON_PULL_REQUEST_CALLS,
  run(input, world) {
    const head = readHeadToCompare(input, world);
    if (head === null) return PASS;
    const comparedHead = resolveComparedHead(head, world);
    const run = (args: readonly string[]) => world.run('git', args);
    const missing = checkFeatureRecords('origin/main', comparedHead, run, true);
    if (missing.length === 0) return PASS;
    return {
      kind: 'refuse',
      rule: 'feature-records',
      summary: 'opened a pull request without the records each app it changes needs',
      lines: [
        ...missing,
        '[feature-records] Commit them, then open the pull request. Each change to the code after a review asks for another one, so run it on finished work. If the work needs its preview first, ask the operator.',
      ],
    };
  },
};
