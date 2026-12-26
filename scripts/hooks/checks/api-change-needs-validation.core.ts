// @FollowsBlueprint utils-pure-module
import { type Check, PASS } from '../check.core.ts';
import { checkFeatureRecords, type RunGit } from '../../pr/feature-records.core.ts';
import {
  PULL_REQUEST_TOOLS,
  readPullRequestCall,
  runGitWhereCalled,
} from '../pull-request-call.core.ts';

function resolveComparedHead(head: string, git: RunGit): string {
  if (head === '') return 'HEAD';
  git(['fetch', '-q', 'origin', 'main', head]);
  const verified = git(['rev-parse', '-q', '--verify', `origin/${head}`]);
  return verified.status === 0 ? `origin/${head}` : 'HEAD';
}

export const apiChangeNeedsValidation: Check = {
  name: 'api-change-needs-validation',
  tools: PULL_REQUEST_TOOLS,
  run(input, world) {
    const call = readPullRequestCall(input, world);
    if (call?.kind !== 'create') return PASS;
    const git = runGitWhereCalled(call, world);
    const missing = checkFeatureRecords('origin/main', resolveComparedHead(call.head, git), git);
    if (missing.length === 0) return PASS;
    return {
      kind: 'refuse',
      rule: 'feature-records',
      summary: 'opened a pull request without the records CI asks of each app it changes',
      lines: [
        ...missing,
        '[feature-records] Commit them, then open the pull request. A branch gets two validation rounds, so run them on finished work. If the work needs its preview first, ask the operator.',
      ],
    };
  },
};
