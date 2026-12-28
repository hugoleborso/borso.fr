import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPTS = import.meta.dirname;
const STYLESHEET =
  '@theme { --spacing: 0.25rem; --text-title: 19px; --color-ink: #000; }\n@custom-variant narrow (@media (width < 22rem));\n@custom-variant sideways { @media (min-width: 601px) and (max-height: 40rem) { @slot; } }\n';
const folders: string[] = [];

function judge(files: Readonly<Record<string, string>>) {
  const app = mkdtempSync(join(tmpdir(), 'tailwind-classes-'));
  folders.push(app);
  mkdirSync(join(app, 'site/src/styles'), { recursive: true });
  for (const [path, content] of Object.entries({ 'src/styles/tokens.css': STYLESHEET, ...files })) {
    writeFileSync(join(app, 'site', path), content);
  }
  const run = spawnSync(
    'node',
    [
      '--import',
      resolve(SCRIPTS, 'typescript-resolve.mjs'),
      resolve(SCRIPTS, 'check-tailwind-classes-generate.ts'),
      app,
    ],
    { encoding: 'utf8' },
  );
  return { status: run.status, output: run.stderr.replaceAll(`${app}/site/`, '') };
}

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

describe('check-tailwind-classes-generate', () => {
  it.each([
    ['a step the scale does not hold', "const a = <p className='gap-1.125' />;", 'gap-1.125'],
    [
      'a variant that writes an invalid media query',
      "const a = <p className='not-sideways:hidden' />;",
      'not-sideways:hidden',
    ],
    [
      'a list of classes outside className',
      "const tone = { quiet: 'flex gap-1.125' };",
      'gap-1.125',
    ],
  ])('refuses %s', (_case, source, silent) => {
    const { status, output } = judge({ 'src/a.tsx': source });
    expect(output).toContain(`src/a.tsx: ${silent}`);
    expect(status).toBe(1);
  });

  it.each([
    'narrow:text-title',
    'narrow:*:text-title',
    "narrow:has-[[data-x='y']]:text-[larger]",
    'narrow:text-(length:--text-title)',
    'max-[374px]:text-[13px]',
    '[@media(width<375px)]:text-title',
    'min-[375px]:text-title',
    'max-[400px]:text-title',
    '[@media(375px>width)]:text-title',
    '[@media(900px>width>300px)]:text-title',
    'narrow:[font:700_15px_serif]',
  ])('refuses %s, a size of letters kept for a narrow phone', (name) => {
    const source = `const a = clsx('flex', { "${name}": isLong });`;
    const { status, output } = judge({ 'src/a.tsx': source });
    expect(output).toContain(`src/a.tsx: ${name} keeps a size of letters for a narrow phone`);
    expect(status).toBe(1);
  });

  it.each([
    ['a key of an object', "{ 'narrow:text-title': isLong }"],
    ['a template', '{ plain: `${BASE} narrow:text-title gap-${step}` }'],
    ['markup in a string', '\'<p class="flex narrow:text-title">x</p>\''],
  ])('reads it in %s, as the build does', (_case, value) => {
    const { output } = judge({ 'src/a.ts': `export const look = ${value};` });
    expect(output).toContain('src/a.ts: narrow:text-title keeps');
  });

  it('refuses it in a page too', () => {
    expect(judge({ 'index.html': '<p class="flex gap-1.125"></p>' }).output).toContain(
      'index.html: gap-1.125',
    );
  });

  it('lets through classes that generate, plain words, and a marker another class selects', () => {
    const page =
      '<p class="gap-in [.gap-in_&]:hidden sideways:hidden gap-1.25 narrow:text-ink narrow:gap-1.25 @max-[18rem]:text-title max-[401px]:text-title min-[40rem]:text-title"></p>';
    expect(
      judge({
        'index.html': page,
        'src/a.tsx': "const a = <p className='group flex' title='what is-closed says' />;",
        'src/a.test.tsx': "const a = <p className='gap-1.125' />;",
      }),
    ).toEqual({ status: 0, output: '' });
  });
});
