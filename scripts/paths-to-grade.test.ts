import { spawn } from 'node:child_process';
import { text } from 'node:stream/consumers';
import { setTimeout as wait } from 'node:timers/promises';
import { expect, it } from 'vitest';

const SLOWER_THAN_THE_START_OF_NODE_MILLISECONDS = 1000;

it('waits for a list its writer has not written yet', async () => {
  const reader = spawn(process.execPath, ['scripts/paths-to-grade.ts'], {
    cwd: `${import.meta.dirname}/..`,
  });
  const printed = Promise.all([text(reader.stdout), text(reader.stderr)]);
  await wait(SLOWER_THAN_THE_START_OF_NODE_MILLISECONDS);
  reader.stdin.end('scripts/quality/test-titles.ts\n');

  const [paths, failure] = await printed;

  expect(failure).not.toContain('EAGAIN');
  expect(paths).toBe('scripts/quality/test-titles.ts\n');
});
