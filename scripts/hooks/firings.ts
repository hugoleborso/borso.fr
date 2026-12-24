// @FollowsBlueprint adapter-external-service
import { spawnSync } from 'node:child_process';
import { appendFileSync, globSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { FIRING_LOG, foldFirings, TALLY_DIRECTORY, totalFirings } from './firings.core.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const USAGE = 'usage: node scripts/hooks/firings.ts fold | report\n';

function readGit(...args: string[]): string {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
}

function fold(): void {
  const branch = readGit('symbolic-ref', '--short', '-q', 'HEAD');
  if (branch === '') return;
  const log = join(readGit('rev-parse', '--path-format=absolute', '--git-common-dir'), FIRING_LOG);
  const taken = `${log}.${process.pid}`;
  renameSync(log, taken);
  const tally = join(TALLY_DIRECTORY, `${branch}.tsv`);
  mkdirSync(dirname(join(ROOT, tally)), { recursive: true });
  appendFileSync(join(ROOT, tally), foldFirings(readFileSync(taken, 'utf8')));
  rmSync(taken);
  readGit('add', '--', tally);
}

async function report(): Promise<void> {
  const { CHECKS_BY_EVENT } = await import('./hook-events.ts');
  const names = Object.values(CHECKS_BY_EVENT).flatMap((checks) => checks.map(({ name }) => name));
  const files = globSync(`${TALLY_DIRECTORY}/**/*.tsv`, { cwd: ROOT });
  const tallies = files.map((file) => readFileSync(join(ROOT, file), 'utf8'));
  const lines = totalFirings(names, tallies).map(
    ({ check, count, lastDay }) => `${count}\t${lastDay ?? 'never'}\t${check}\n`,
  );
  process.stdout.write(lines.join(''));
}

const command = process.argv[2];
if (command === 'fold') fold();
else if (command === 'report') await report();
else {
  process.stderr.write(USAGE);
  process.exitCode = 1;
}
