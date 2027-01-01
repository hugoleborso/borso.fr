import { defineGate, type Finding, judgeFindings } from './runner.core.ts';

const JUDGES_THE_CODE =
  /\b(?:vitest|stryker|mutate-changed|oxlint|typecheck|test:[a-z]+|format:check)\b/u;
const STARTS_AFTER_A_MERGE = /^ {2}(?:push|schedule):/mu;
const STARTS_ON_A_PULL_REQUEST = /^ {2}pull_request:/mu;
const LEAVES_PULL_REQUESTS_OUT =
  /^ {4}if:.*github\.event_name (?:!= 'pull_request'|== '(?:push|schedule|workflow_dispatch)')/mu;

function blankComments(workflow: string): string {
  return workflow.replaceAll(/^[ \t]*#.*$/gmu, '');
}

function listJobs(jobs: string): readonly string[] {
  return jobs.split(/^(?= {2}[a-z][\w-]*:$)/mu).slice(1);
}

function listLateJobs(workflow: string): readonly Finding[] {
  const start = workflow.search(/^jobs:$/mu);
  const triggers = workflow.slice(0, start);
  if (!STARTS_AFTER_A_MERGE.test(triggers)) return [];
  const isWholeWorkflowLate = !STARTS_ON_A_PULL_REQUEST.test(triggers);
  return listJobs(workflow.slice(start))
    .filter((job) => JUDGES_THE_CODE.test(job))
    .filter((job) => isWholeWorkflowLate || LEAVES_PULL_REQUESTS_OUT.test(job))
    .map((job) => ({
      line: workflow.slice(0, workflow.indexOf(job)).split('\n').length,
      why: `job ${job.trim().split(':')[0] ?? ''} judges the code, and never runs on a pull request`,
    }));
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^\.github\/workflows\/.*\.yml$/u,
  subjects: ({ list }) => list(/^\.github\/workflows\/.*\.yml$/u).map((at) => ({ at })),
  isTouched: ({ at }, { paths }) => paths.has(at),
  judge: ({ at }, { read }) => judgeFindings(listLateJobs(blankComments(read(at)))),
  advice:
    'Its red would land on main, after the last moment the change could be stopped. Run it in ci.yml on the pull request. See docs/dantotsus/the-inspection-that-came-after-the-merge.md.',
});
