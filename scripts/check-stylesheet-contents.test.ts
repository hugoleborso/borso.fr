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

  it('refuses a large text size that no screen can shrink', () => {
    const sizes = '--text-title: 22px;\n  --text-hero: 2.5rem;\n  --text-body: 1rem;';
    const { status, stdout } = checkApplication({ 'tokens.css': `@theme {\n  ${sizes}\n}\n` });
    expect(status).toBe(1);
    expect(stdout).toContain('--text-title: 22px;');
    expect(stdout).toContain('--text-hero: 2.5rem;');
    expect(stdout).not.toContain('--text-body');
  });

  it('accepts a large text size that is a share of the screen', () => {
    const stylesheet = '@theme {\n  --text-title: min(22px, 5.8667vw);\n}\n';
    expect(checkApplication({ 'tokens.css': stylesheet }).status).toBe(0);
  });

  it.each([
    ['a map of classes', 'clock.ts', "const FACE_BY_PLACE = { bar: 'text-[1.375rem]' };"],
    ['an important class', 'score.tsx', '<b className="!text-[40px]" />'],
    ['a typed length', 'score.tsx', '<b className="text-[length:40px]" />'],
    ['a calculation', 'score.tsx', '<b className="text-[calc(40px)]" />'],
    ['a raw property', 'score.tsx', '<b className="[font-size:calc(40px)]" />'],
    ['a floor', 'rail.tsx', '<h1 className="text-[clamp(38px,4.2vw,56px)]" />'],
    ['the style of a page', 'mom.html', '<style>h1 { font-size: 3em; }</style>'],
    ['a style of its own', 'mom.html', '<p style="font-size: 40px">Hi</p>'],
    [
      'a second step in another string',
      'bar.ts',
      "clsx('type-26', { 'narrow:text-base': isLong })",
    ],
    ['a second step', 'score.tsx', '<b className="text-2xl narrow:text-xl" />'],
    [
      'a small second step',
      'meter.ts',
      "const VALUE = ' text-xl max-[22rem]:text-lg leading-none';",
    ],
    ['a page of markup', 'index.html', '<a class="text-[22px]">Art</a>'],
  ])('refuses a large fixed text in %s', (_case, name, text) => {
    const { status, stdout } = checkApplication({ 'tokens.css': STYLESHEET, [name]: text });
    expect(status).toBe(1);
    expect(stdout).toContain('keeps its size on every screen');
  });

  it.each([
    'narrow:text-title',
    'max-[22rem]:[&_h1]:text-title',
    'narrow:*:text-sm',
    'narrow:text-(length:--text-title)',
    'narrow:text-[min(1rem,4vw)]',
    'narrow:has-[[data-x]]:text-sm',
    'narrow:group-data-[state=open]/menu:!text-sm',
  ])('refuses %s, a size kept for a narrow phone', (name) => {
    const tokens = '@theme {\n  --text-title: 19px;\n}\n';
    const text = `<b className="${name}" />`;
    const { status, stdout } = checkApplication({ 'tokens.css': tokens, 'a.tsx': text });
    expect(status).toBe(1);
    expect(stdout).toContain('has a size of its own on a narrow phone');
  });

  it.each([
    'text-[13px]',
    'text-[11.3em]',
    'type-26',
    'narrow:text-center',
    'narrow:text-ink',
    'narrow:text-[#fff]',
    'text-[min(3rem,20cqi)]',
  ])('accepts %s', (name) => {
    const text = `<b className="${name}" />`;
    expect(checkApplication({ 'tokens.css': STYLESHEET, 'a.tsx': text }).status).toBe(0);
  });
});
