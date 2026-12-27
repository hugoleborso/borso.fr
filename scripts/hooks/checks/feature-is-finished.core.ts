// @FollowsBlueprint utils-pure-module
import { type Check, type HookInput, type HookWorld, PASS, type Verdict } from '../check.core.ts';
import { readPullRequestCall } from '../pull-request-call.core.ts';
import { listToolCalls, readRows, type ToolCall } from '../transcript.core.ts';

const PRODUCT_PATH = /^(?:apps|packages\/shared|infra)\//u;
const SPEC_PATH = /^docs\/features\/[^/]+\/[^/]+\/spec\/spec\.md$/u;
const SUCCESS_QUERY = /^#+ Success(?: figure)?$(?:\n(?!#).*)*\bSELECT\b/imu;
const NO_FEATURE = /^(?:docs: lessons from PR|(?:build|chore)\(deps(?:-dev)?\))/u;
const PULL_REQUEST = /(?:#|pull\/|pr-)(\d+)/gu;
const SHA_LENGTH = 40;
const START_SESSION = /^mcp__(?:claude-code-remote__create|ccd_session__start)_session$/u;
const CREATE_TRIGGER = 'mcp__claude-code-remote__create_trigger';
const RENAME_SESSION = 'mcp__claude-code-remote__set_session_title';
const AGREED_ENDING = /^(?:Feature terminée|Bloqué) : \S/u;

interface Merge {
  readonly number: string;
  readonly later: readonly ToolCall[];
}

interface MergedPullRequest {
  readonly title: string;
  readonly sha: string;
}

function listMerges(calls: readonly ToolCall[], world: HookWorld): Merge[] {
  const merges = calls.flatMap(({ name, input }, index) => {
    const call = readPullRequestCall({ tool_name: name, tool_input: input }, world);
    if (call?.kind !== 'merge' || call.number === '') return [];
    return [
      { number: call.number, later: calls.slice(index + 1).filter(({ hasFailed }) => !hasFailed) },
    ];
  });
  return [...new Map(merges.map((merge) => [merge.number, merge])).values()];
}

function readMergedPullRequest(number: string, world: HookWorld): MergedPullRequest | null {
  const { status, stdout } = world.run('gh', [
    'api',
    `repos/{owner}/{repo}/pulls/${number}`,
    '--jq',
    'select(.merged) | .merge_commit_sha + " " + .title',
  ]);
  if (status !== 0 || stdout === '') return null;
  return { sha: stdout.slice(0, SHA_LENGTH), title: stdout.slice(SHA_LENGTH + 1) };
}

function isKaizenStart({ name, input }: ToolCall, number: string): boolean {
  const prompt = String(input['prompt']);
  const isAboutPullRequest = [...prompt.matchAll(PULL_REQUEST)].some(
    ([, named]) => named === number,
  );
  return START_SESSION.test(name) && prompt.includes('after-task-kaizen') && isAboutPullRequest;
}

function listMissingSteps({ number, later }: Merge, world: HookWorld): string[] {
  const pullRequest = readMergedPullRequest(number, world);
  if (pullRequest === null || NO_FEATURE.test(pullRequest.title)) return [];
  const { sha } = pullRequest;
  world.run('git', ['fetch', '-q', 'origin', 'main']);
  const changed = world.run('git', ['diff', '--name-only', `${sha}^1`, sha]).stdout.split('\n');
  const specs = changed.filter((path) => SPEC_PATH.test(path));
  const isKaizenDue = changed.some((path) => PRODUCT_PATH.test(path));
  const isCheckDue = specs.some((path) =>
    SUCCESS_QUERY.test(world.run('git', ['show', `${sha}:${path}`]).stdout),
  );
  const isEndingDue = isKaizenDue || specs.length > 0;
  return [
    ...(isKaizenDue && !later.some((call) => isKaizenStart(call, number))
      ? [`the kaizen of #${number}, in a session of its own (step 5)`]
      : []),
    ...(isCheckDue && !later.some(({ name }) => name === CREATE_TRIGGER)
      ? [`the scheduled success check of #${number} (step 6)`]
      : []),
    ...(isEndingDue &&
    !later.some(
      ({ name, input }) => name === RENAME_SESSION && AGREED_ENDING.test(String(input['title'])),
    )
      ? [`the title « Feature terminée : … » of this session, after #${number} (step 8)`]
      : []),
  ];
}

function judgeEnd(input: HookInput, world: HookWorld): Verdict {
  if (input.stop_hook_active === true) return PASS;
  const transcript = String(world.readText(String(input.transcript_path)));
  const merges = listMerges(listToolCalls(readRows(transcript)), world);
  const missing = merges.flatMap((merge) => listMissingSteps(merge, world));
  if (missing.length === 0) return PASS;
  return {
    kind: 'block',
    reason: [
      '[feature-is-finished] This session merged a feature, and /check-feature-success is not done. Missing:',
      ...missing.map((step) => `- ${step}`),
      'Do them now, in that order. When one cannot be done here, say which and why in the reply.',
    ].join('\n'),
  };
}

export const featureIsFinished: Check = {
  name: 'feature-is-finished',
  tools: null,
  run(input, world) {
    try {
      return judgeEnd(input, world);
    } catch {
      return PASS;
    }
  },
};
