// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS } from '../check.core.ts';
import { checkFeatureRecords } from '../../pr/feature-records.core.ts';
import { locatePullRequestCall, ON_PULL_REQUEST_CALLS } from '../pull-request-call.core.ts';
import { readGitIn } from '../worked-checkout.core.ts';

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
    const located = locatePullRequestCall(input, world);
    if (located?.call.kind !== 'create') return PASS;
    const checkout = readGitIn(located.directory, input, world);
    const comparedHead = resolveComparedHead(located.call.head, checkout);
    const run = (args: readonly string[]) => checkout.run('git', args);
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
