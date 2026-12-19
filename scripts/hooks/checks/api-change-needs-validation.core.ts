// @FollowsBlueprint utils-pure-module
import { type Check, type HookInput, type HookWorld, PASS, refuse } from '../check.core.ts';
import {
  changesCode,
  composeFirstFiles,
  isFrontEndCode,
  isTechnicalReport,
  isVisualReport,
  selectAppCode,
} from '../../pr/feature-records.core.ts';
import { PULL_REQUEST_TOOLS, readPullRequestCall } from '../pull-request-call.core.ts';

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
  tools: PULL_REQUEST_TOOLS,
  run(input, world) {
    const head = readHeadToCompare(input, world);
    if (head === null) return PASS;
    const comparedHead = resolveComparedHead(head, world);
    const { stdout } = world.run('git', ['diff', '--name-only', `origin/main...${comparedHead}`]);
    const changed = stdout.split('\n');
    const base = world.run('git', ['merge-base', 'origin/main', comparedHead]).stdout.trim();
    const isCodeChange = changesCode(base, comparedHead, (args) => world.run('git', args));
    const codeFiles = selectAppCode(changed, isCodeChange);
    const siteFiles = codeFiles.filter(isFrontEndCode);
    if (codeFiles.length > 0 && !changed.some(isTechnicalReport)) {
      return refuse(
        'technical-validation',
        'opened a pull request changing app code without a technical-validation report',
        [
          `this branch changes ${String(codeFiles.length)} file(s) under apps/*/api/ or apps/*/site/ and commits no technical-validation report.`,
          'Run /technical-validation, commit its report under docs/features/<app>/<slug>/validation/, then open the pull request.',
          'Run it on finished work. A branch gets two rounds, and a round run on unfinished code to get past this gate is spent: PR #298 merged on a FAIL verdict that way.',
          'If the work needs its preview before it is finished, ask the operator.',
          `First files: ${composeFirstFiles(codeFiles)}`,
        ],
      );
    }
    if (siteFiles.length === 0 || changed.some(isVisualReport)) return PASS;
    return refuse(
      'visual-validation',
      'opened a pull request changing a front end without a visual-validation report',
      [
        `this branch changes ${String(siteFiles.length)} front-end file(s) under apps/*/site/ and commits no visual-validation report.`,
        'Run /visual-validation once the work is finished, commit its report under docs/features/<app>/<slug>/validation/, then open the pull request.',
        `First files: ${composeFirstFiles(siteFiles)}`,
      ],
    );
  },
};
