import { resolve } from 'node:path';
import { launchGates } from './launch-gates.ts';

const words = process.argv.slice(2);
const { status, counts, refusals } = await launchGates({
  root: resolve(import.meta.dirname, '../..'),
  callerFolder: process.cwd(),
  words,
});

const isCommit = words[0] === '--staged';
if (refusals.length > 0) process.stderr.write(`${refusals.join('\n')}\n`);
if (!isCommit || status !== 0) process.stdout.write(`${counts.join('\n')}\n`);
process.exitCode = status;
