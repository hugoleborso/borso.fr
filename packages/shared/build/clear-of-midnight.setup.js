import { setTimeout as sleep } from 'node:timers/promises';
import { beforeEach } from 'vitest';

const LONGEST_TEST_MS = 30_000;
const parisDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });

beforeEach(async () => {
  const isMidnightNear =
    parisDay.format(Date.now()) !== parisDay.format(Date.now() + LONGEST_TEST_MS);
  if (isMidnightNear) await sleep(LONGEST_TEST_MS);
});
