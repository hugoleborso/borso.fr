import { execFileSync, spawn } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const WALK = `#!/usr/bin/env bash
echo walked >> "$TMPDIR/walks"
sleep 0.4
echo "$RESULT"
[[ "$RESULT" == *'no defect'* ]]
`;

function createCheckout(): string {
  const root = mkdtempSync(join(tmpdir(), 'screens-'));
  mkdirSync(join(root, 'scripts', 'browser'), { recursive: true });
  mkdirSync(join(root, 'bin'));
  copyFileSync('scripts/screens.sh', join(root, 'scripts', 'screens.sh'));
  const browsers = join(root, 'scripts', 'browser', 'playwright-browsers.sh');
  writeFileSync(browsers, '#!/usr/bin/env bash\n');
  writeFileSync(join(root, 'bin', 'pnpm'), WALK);
  for (const file of [browsers, join(root, 'bin', 'pnpm')]) chmodSync(file, 0o755);
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root });
  git('init', '-q');
  writeFileSync(join(root, '.gitignore'), 'bin\nwalks\n*.lock\n');
  git('add', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  return root;
}

async function walk(root: string, result: string, args: readonly string[]) {
  const child = spawn('bash', [join(root, 'scripts', 'screens.sh'), ...args], {
    env: {
      ...process.env,
      TMPDIR: root,
      RESULT: result,
      PATH: `${join(root, 'bin')}:${process.env['PATH'] ?? ''}`,
    },
  });
  let printed = '';
  child.stdout.on('data', (chunk: Buffer) => {
    printed += chunk.toString();
  });
  const status = await new Promise((resolve) => {
    child.on('close', resolve);
  });
  return { status, printed };
}

const countWalks = (root: string): number =>
  readFileSync(join(root, 'walks'), 'utf8').trim().split('\n').length;

// @FollowsBlueprint test-artifact-audit
describe('screens.sh', () => {
  it('gives a caller that waited for the same walk its clean result', async () => {
    const root = createCheckout();
    const both = [walk(root, 'no defect', ['pragma']), walk(root, 'no defect', ['pragma'])];
    const clean = { status: 0, printed: 'no defect\n' };
    expect(await Promise.all(both)).toEqual([clean, clean]);
    expect(countWalks(root)).toBe(1);
  });

  it.each([
    ['another application', 'no defect', ['talos'], 0],
    ['a build that is not made again', 'no defect', ['pragma', '--skip-build'], 0],
    ['a walk that found a defect', 'cut: text', ['pragma'], 1],
  ])('walks again for %s', async (_case, result, args, status) => {
    const root = createCheckout();
    const both = await Promise.all([walk(root, result, ['pragma']), walk(root, result, args)]);
    expect(both.map((run) => run.status)).toEqual([status, status]);
    expect(countWalks(root)).toBe(2);
  });

  it('walks again over files nobody committed, and when nothing was waited for', async () => {
    const root = createCheckout();
    await walk(root, 'no defect', ['pragma']);
    await walk(root, 'no defect', ['pragma']);
    expect(countWalks(root)).toBe(2);
    writeFileSync(join(root, 'pnpm-workspace.yaml'), '');
    await Promise.all([walk(root, 'no defect', ['pragma']), walk(root, 'no defect', ['pragma'])]);
    expect(countWalks(root)).toBe(4);
  });
});
