import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const STANDARD_14_PULL_REQUEST_CI_BUDGET_MINUTES = 10;
const CI_WORKFLOW = readFileSync(
  resolve(import.meta.dirname, '../.github/workflows/ci.yml'),
  'utf8',
);

const jobTimeouts = (workflow: string): Map<string, number | undefined> => {
  const jobsSection = workflow.slice(workflow.search(/^jobs:$/m));
  const blocks = jobsSection.split(/^ {2}(?=[a-z][a-z0-9-]*:$)/m).slice(1);
  return new Map(
    blocks.map((block) => {
      const timeout = /^ {4}timeout-minutes: (\d+)$/m.exec(block)?.[1];
      return [
        block.slice(0, block.indexOf(':')),
        timeout === undefined ? undefined : Number(timeout),
      ];
    }),
  );
};

describe('ci.yml runtime budget', () => {
  it('reads every job of the workflow', () => {
    expect(jobTimeouts(CI_WORKFLOW).size).toBeGreaterThan(1);
  });

  it.each([...jobTimeouts(CI_WORKFLOW)])(
    'caps job %s within the ten-minute budget',
    (_job, timeout) => {
      expect(timeout).toBeDefined();
      expect(timeout).toBeLessThanOrEqual(STANDARD_14_PULL_REQUEST_CI_BUDGET_MINUTES);
    },
  );

  it('refuses a job capped past the budget', () => {
    const workflow = 'jobs:\n  fast:\n    timeout-minutes: 10\n  slow:\n    timeout-minutes: 60\n';
    expect(jobTimeouts(workflow)).toEqual(
      new Map([
        ['fast', 10],
        ['slow', 60],
      ]),
    );
  });
});
