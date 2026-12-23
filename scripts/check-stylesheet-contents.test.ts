import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = 'check-stylesheet-contents.sh';
const STYLESHEET = '@theme {\n  --spacing-bar: 1rem;\n}\n';
const repositories: string[] = [];

function checkApplication(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'stylesheet-'));
  repositories.push(root);
  const source = join(root, 'apps/demo/site/src');
  mkdirSync(source, { recursive: true });
  mkdirSync(join(root, 'scripts'));
  copyFileSync(join(import.meta.dirname, SCRIPT), join(root, 'scripts', SCRIPT));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(source, name), text);
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['add', '.'], { cwd: root });
  return spawnSync('bash', [join(root, 'scripts', SCRIPT)], { encoding: 'utf8' });
}

afterEach(() => {
  for (const root of repositories.splice(0)) rmSync(root, { recursive: true });
});

describe('check-stylesheet-contents', () => {
  it.each([
    'h-(--spacing-bar)',
    'h-(length:--spacing-bar)',
    'bg-(--color-${tone})',
    'var(--spacing-gone, 1px)',
  ])('accepts %s', (utility) => {
    const result = checkApplication({ 'app.css': STYLESHEET, 'Bar.tsx': utility });
    expect(result.stdout).not.toContain('FAIL');
    expect(result.status).toBe(0);
  });

  it.each(['h-(--spacing-gone)', 'h-(length:--spacing-gone)'])(
    'refuses %s, which nothing declares',
    (utility) => {
      const result = checkApplication({ 'app.css': STYLESHEET, 'Bar.tsx': utility });
      expect(result.stdout).toContain('reads a property nothing declares: --spacing-gone');
      expect(result.status).toBe(1);
    },
  );

  it('refuses a second stylesheet', () => {
    const result = checkApplication({ 'app.css': STYLESHEET, 'other.css': STYLESHEET });
    expect(result.stdout).toContain('apps/demo ships more than one stylesheet');
    expect(result.status).toBe(1);
  });
});
