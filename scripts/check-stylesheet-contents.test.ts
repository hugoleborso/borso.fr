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

  it('refuses an application that lets its large texts leave their box', () => {
    const files = { 'app.css': STYLESHEET, 'main.tsx': 'createRoot(root).render(<App />);' };
    expect(checkApplication(files).stdout).toContain('main.tsx never calls keepLargeTextInItsBox');
    const kept = { ...files, 'main.tsx': `keepLargeTextInItsBox();\n${files['main.tsx']}` };
    expect(checkApplication(kept).status).toBe(0);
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
    ['a calculation of a page', 'mom.html', '<style>h1 { font-size: calc(40px); }</style>'],
    ['a floor of a page', 'mom.html', '<style>h1 { font-size: max(9vw, 40px); }</style>'],
    ['the short form of a page', 'mom.html', '<style>h1 { font:700 40px/1 serif; }</style>'],
    ['the short form alone', 'mom.html', '<style>h1 { font: 2rem serif; }</style>'],
    ['a floor in the short form', 'a.html', '<p style="font:700 max(9vw, 40px)/1 serif">'],
    ['a calculation in the short form', 'a.html', '<p style="font: var(--w) calc(40px) serif">'],
    ['the short form in a class', 'a.tsx', '<b className="[font:700_40px_serif]" />'],
    ['a floor in a class', 'a.tsx', '<b className="text-[max(40px,9vw)]" />'],
    ['a second floor in a class', 'a.tsx', '<b className="text-[max(9vw,_40px)]" />'],
    ['a floor after a calculation', 'a.html', '<p style="font-size:max(calc(1vw + 1px), 40px)">'],
    ['a style of its own', 'mom.html', '<p style="font-size: 40px">Hi</p>'],
    ['a page of markup', 'index.html', '<a class="text-[22px]">Art</a>'],
  ])('refuses a large fixed text in %s', (_case, name, text) => {
    const { status, stdout } = checkApplication({ 'tokens.css': STYLESHEET, [name]: text });
    expect(status).toBe(1);
    expect(stdout).toContain('keeps its size on every screen');
  });

  it('does not take the line height of a short font for its size', () => {
    const page = '<style>p { font: 700 16px / 24px serif; }</style>';
    expect(checkApplication({ 'tokens.css': STYLESHEET, 'index.html': page }).status).toBe(0);
  });

  it.each([
    'text-[13px]',
    'text-[11.3em]',
    'type-26',
    'text-[max(13px,min(5vw,40px))]',
    '[font:700_min(5vw,_40px)_serif]',
    'text-[min(3rem,20cqi)]',
  ])('accepts %s', (name) => {
    const text = `<b className="${name}" />`;
    expect(checkApplication({ 'tokens.css': STYLESHEET, 'a.tsx': text }).status).toBe(0);
  });
});
