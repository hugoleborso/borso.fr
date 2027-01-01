import { isMap, isNode, isScalar, LineCounter, parseDocument } from 'yaml';
import { readObject } from './json.utils.ts';
import type { Repository } from './repository.types.ts';
import { defineGate, type Finding, judgeFindings } from './runner.core.ts';

const WORKFLOW = /^\.github\/workflows\/.*\.ya?ml$/u;
const JUDGES_THE_CODE =
  /\b(?:vitest|stryker|mutate-changed|oxlint|typecheck|tsc|knip|test:[a-z]+|format:check|gates\/run)\b|\bpnpm\b.*\s(?:test|lint|screens)\b/u;
const CALLED_SCRIPT = /(?:[\w.-]+\/)+[\w.-]+\.sh\b/gu;
const CALLED_ACTION = /^\.\/\.github\/actions\/.+$/gmu;
const COMMENT = /^[ \t]*#.*$/gmu;
const ON_A_PULL_REQUEST = /(?<!![ (]*)github\.event_name == 'pull_request'/gu;
const READS_THE_EVENT = /\bevent_name\b|\bGITHUB_EVENT_NAME\b/u;
const READS_WHAT_STARTED_IT = /\b(?:github|env|vars|inputs)\b/u;
const EACH_PUSH = ['opened', 'synchronize'];

type Mapping = ReturnType<typeof readObject>;

interface Job {
  readonly name: string;
  readonly line: number;
  readonly body: Mapping;
}

function listTexts(value: unknown): readonly string[] {
  if (typeof value === 'string') return [value];
  return Object.values(readObject(value)).flatMap(listTexts);
}

function readTriggers(on: unknown): Mapping {
  if (typeof on !== 'string' && !Array.isArray(on)) return readObject(on);
  return Object.fromEntries(listTexts(on).map((name) => [name, null]));
}

function isStartedByEachPush(on: unknown): boolean {
  const triggers = readTriggers(on);
  if (!('pull_request' in triggers)) return false;
  return Object.entries(readObject(triggers['pull_request'])).every(([filter, value]) => {
    const kept = listTexts(value);
    if (filter === 'types') return EACH_PUSH.every((type) => kept.includes(type));
    return filter === 'branches' && kept.includes('main');
  });
}

function readWorkflow(text: string): { readonly on: unknown; readonly jobs: readonly Job[] } {
  const lines = new LineCounter();
  const document = parseDocument(text, { lineCounter: lines });
  const [error] = document.errors;
  if (error !== undefined) throw error;
  const jobs = document.get('jobs');
  if (!isMap(jobs)) throw new Error('its `jobs:` names no job');
  return {
    on: document.toJS().on,
    jobs: jobs.items.map(({ key, value }) => ({
      name: String(key),
      line: lines.linePos(isScalar(key) ? (key.range?.[0] ?? 0) : 0).line,
      body: readObject(isNode(value) ? value.toJS(document) : value),
    })),
  };
}

function listCalledFiles(text: string): readonly string[] {
  const scripts = [...text.matchAll(CALLED_SCRIPT)].map(([path]) => path);
  const actions = [...text.matchAll(CALLED_ACTION)].map(([path]) => path.slice('./'.length));
  return [...scripts, ...actions.flatMap((at) => [`${at}/action.yml`, `${at}/action.yaml`])];
}

function isJudgingTheCode(body: Mapping, { has, read }: Repository): boolean {
  const texts = listTexts(body).map((text) => text.replaceAll(COMMENT, ''));
  const seen = new Set<string>();
  for (const text of texts) {
    if (JUDGES_THE_CODE.test(text)) return true;
    for (const path of listCalledFiles(text)) {
      if (seen.has(path) || !has(path)) continue;
      seen.add(path);
      texts.push(read(path).replaceAll(COMMENT, ''));
    }
  }
  return false;
}

function isLeavingPullRequestsOut(condition: unknown): boolean {
  const others = String(condition ?? '').replaceAll(ON_A_PULL_REQUEST, '');
  return READS_WHAT_STARTED_IT.test(others);
}

function isSkippedOnAPullRequest(job: Job, jobs: readonly Job[]): boolean {
  if (isLeavingPullRequestsOut(job.body['if'])) return true;
  const needs = listTexts(job.body['needs']);
  return jobs.some((other) => needs.includes(other.name) && isSkippedOnAPullRequest(other, jobs));
}

function isPartlySkipped({ body }: Job, repository: Repository): boolean {
  const steps = Object.values(readObject(body['steps'])).map(readObject);
  return (
    steps.some(
      (step) => isLeavingPullRequestsOut(step['if']) && isJudgingTheCode(step, repository),
    ) ||
    listTexts(body).some((text) => READS_THE_EVENT.test(text.replaceAll(ON_A_PULL_REQUEST, '')))
  );
}

function listLateJobs(text: string, repository: Repository): readonly Finding[] {
  const { on, jobs } = readWorkflow(text);
  const isWholeWorkflowLate = !isStartedByEachPush(on);
  return jobs
    .filter(({ body }) => isJudgingTheCode(body, repository))
    .filter(
      (job) =>
        isWholeWorkflowLate ||
        isSkippedOnAPullRequest(job, jobs) ||
        isPartlySkipped(job, repository),
    )
    .map(({ name, line }) => ({
      line,
      why: `job ${name} judges the code, and does not run on each push of a pull request`,
    }));
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope: WORKFLOW,
  subjects: ({ list }) => list(WORKFLOW).map((at) => ({ at })),
  isTouched: ({ at }, { paths }) => paths.has(at),
  judge: ({ at }, repository) => judgeFindings(listLateJobs(repository.read(at), repository)),
  advice:
    'Its red would land on main, after the last moment the change could be stopped. Run it in ci.yml on the pull request. See docs/dantotsus/the-inspection-that-came-after-the-merge.md.',
});
