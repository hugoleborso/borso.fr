import { spawnSync } from 'node:child_process';

import { checkFeatureRecords } from './feature-records.core.ts';

const DEFAULT_BASE = 'origin/main';
const DEFAULT_HEAD = 'HEAD';
const FAILED_EXIT_CODE = 1;
const LARGEST_FILE_BYTES = 67_108_864;

const OPENING_FLAG = '--opening';

const isOpening = process.argv.includes(OPENING_FLAG);
const [base = DEFAULT_BASE, head = DEFAULT_HEAD] = process.argv
  .slice(2)
  .filter((argument) => argument !== OPENING_FLAG);

const failures = checkFeatureRecords(
  base,
  head,
  (args) => {
    const result = spawnSync('git', args, { encoding: 'utf8', maxBuffer: LARGEST_FILE_BYTES });
    return { status: result.status ?? FAILED_EXIT_CODE, stdout: result.stdout };
  },
  isOpening,
);

if (failures.length > 0) {
  process.stderr.write(`${failures.join('\n')}\n`);
  process.exit(FAILED_EXIT_CODE);
}
