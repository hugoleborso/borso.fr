import { setTimeout as sleep } from 'node:timers/promises';

const LONGER_THAN_THE_LIMIT_MS = 300;

await sleep(LONGER_THAN_THE_LIMIT_MS);

export const word = 'loaded';
