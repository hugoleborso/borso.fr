import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, '..', '..');
const LONG_TEXT = 'word '.repeat(40);
const FLAT_CATALOGUE = 'apps/pragma/site/src/i18n/fr.json';
const NESTED_CATALOGUE = 'apps/archipel/site/src/i18n/fr/home.json';
const DEEP_CATALOGUE = 'apps/archipel/site/src/i18n/fr/play/board.json';

const createdFolders: string[] = [];

function runIn(checkout: string, command: string, ...args: string[]) {
  const environment = Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'));
  return spawnSync(command, args, {
    cwd: checkout,
    encoding: 'utf8',
    env: Object.fromEntries(environment),
  });
}

function writeCatalogue(checkout: string, catalogue: string, texts: Record<string, string>) {
  const file = path.join(checkout, catalogue);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(texts));
  runIn(checkout, 'git', 'add', '--', catalogue);
}

function commit(checkout: string) {
  const identity = ['-c', 'user.name=test', '-c', 'user.email=test@example.test'];
  runIn(
    checkout,
    'git',
    ...identity,
    'commit',
    '--quiet',
    '--no-verify',
    '--message',
    'catalogues',
  );
}

function checkCopyLength(checkout: string, ...args: string[]) {
  const script = path.join(REPOSITORY_ROOT, 'scripts/pr/check-copy-length.ts');
  return runIn(checkout, path.join(REPOSITORY_ROOT, 'node_modules/.bin/tsx'), script, ...args);
}

function createCheckout(): string {
  const checkout = mkdtempSync(path.join(tmpdir(), 'copy-length-'));
  createdFolders.push(checkout);
  runIn(checkout, 'git', 'init', '--quiet', '--initial-branch=main');
  writeCatalogue(checkout, NESTED_CATALOGUE, { old: LONG_TEXT, title: 'Home' });
  commit(checkout);
  return checkout;
}

afterEach(() => {
  for (const folder of createdFolders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe('check-copy-length', () => {
  it.each([FLAT_CATALOGUE, NESTED_CATALOGUE, DEEP_CATALOGUE])(
    'refuses a long text staged in %s',
    (catalogue) => {
      const checkout = createCheckout();
      writeCatalogue(checkout, catalogue, { added: LONG_TEXT });

      const check = checkCopyLength(checkout);

      expect(check.status).toBe(1);
      expect(check.stderr).toContain(`${catalogue} › added`);
    },
  );

  it('refuses a long text a branch adds to a nested catalogue, as CI reads it', () => {
    const checkout = createCheckout();
    runIn(checkout, 'git', 'switch', '--quiet', '--create', 'feature');
    writeCatalogue(checkout, DEEP_CATALOGUE, { added: LONG_TEXT });
    commit(checkout);

    const check = checkCopyLength(checkout, 'main');

    expect(check.status).toBe(1);
    expect(check.stderr).toContain(`${DEEP_CATALOGUE} › added`);
  });

  it('leaves a long text the change did not touch alone', () => {
    const checkout = createCheckout();
    writeCatalogue(checkout, NESTED_CATALOGUE, { old: LONG_TEXT, title: 'Welcome' });

    const check = checkCopyLength(checkout);

    expect(check.stderr).toBe('');
    expect(check.status).toBe(0);
  });
});

describe('the commit hook', () => {
  it.each([FLAT_CATALOGUE, NESTED_CATALOGUE, DEEP_CATALOGUE])('runs the check for %s', (file) => {
    const hook = readFileSync(path.join(REPOSITORY_ROOT, '.husky/pre-commit'), 'utf8');
    const pattern = /queue_node_check copy-length '([^']+)'/u.exec(hook)?.[1] ?? '^$';

    expect(`M ${file}`).toMatch(new RegExp(pattern, 'u'));
  });
});
