import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from './atoms/raised-button.variants';
import {
  TABLE_BUTTON_CLASS_BY_SIZE,
  TABLE_BUTTON_CLASS_BY_TONE,
} from './atoms/table-button.variants';

const COMPONENTS_DIR = dirname(fileURLToPath(import.meta.url));
const TOKENS = readFileSync(join(COMPONENTS_DIR, '../styles/tokens.css'), 'utf8');
const ROUND_ENOUGH = /\brounded-(?:full|field|panel|tile|3xl|\[22px\])(?![\w-])/;
const DRAWN_SURFACE =
  /(?<![\w-])(?:raised-button|bg-(?!transparent|clip|origin)[\w-]+|border-(?:2|4|\[)|shadow-(?!none)[\w-]+)/;
const CANCELLED_OUTLINE = /(?<![\w:-])outline-(?:none|hidden)(?![\w-])/;
const FOCUS_OUTLINE = /focus[\w-]*:outline-/;

const COLOURS_NAMED_BY_A_TEMPLATE = /^(?:player|tile)-/;

const siteCode = readdirSync(join(COMPONENTS_DIR, '..'), { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test'))
  .map((file) => readFileSync(join(COMPONENTS_DIR, '..', file), 'utf8'))
  .join('\n');
const sources = readdirSync(COMPONENTS_DIR, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test'))
  .map((file) => ({ file, source: readFileSync(join(COMPONENTS_DIR, file), 'utf8') }));
const components = sources.filter(({ file }) => file.endsWith('.tsx'));

function listTags(source: string, tag: string): readonly string[] {
  return source
    .split(new RegExp(`<${tag}\\b`))
    .slice(1)
    .map((rest) => rest.slice(0, rest.search(/\n\s*>|[^=]>/) + 1));
}

function listFilesWriting(word: RegExp): readonly string[] {
  return components.filter(({ source }) => word.test(source)).map(({ file }) => file);
}

function listTonesWith(tones: Readonly<Record<string, string>>, face: string): readonly string[] {
  return Object.keys(tones).filter((tone) => tones[tone]?.split(' ').includes(face));
}

// @FollowsBlueprint test-source-invariant
describe('the look of the lagoon', () => {
  it('fills one tone in yellow, the main action, and one in red, the destructive one', () => {
    expect(listTonesWith(RAISED_BUTTON_CLASS_BY_TONE, 'face-main')).toStrictEqual(['go']);
    expect(listTonesWith(RAISED_BUTTON_CLASS_BY_TONE, 'face-destructive')).toStrictEqual(['stop']);
    expect(listTonesWith(TABLE_BUTTON_CLASS_BY_TONE, 'face-main')).toStrictEqual(['primary', 'go']);
    expect(listTonesWith(TABLE_BUTTON_CLASS_BY_TONE, 'face-destructive')).toStrictEqual([
      'danger',
      'stop',
    ]);
    expect(TOKENS).toMatch(/@utility face-main \{[^}]*--face: var\(--color-sun\);/);
    expect(TOKENS).toMatch(/@utility face-destructive \{[^}]*--face: var\(--color-destructive\);/);
  });

  it('writes the label of every tone but the bare icon in the font of the buttons', () => {
    expect(
      Object.entries(TABLE_BUTTON_CLASS_BY_TONE)
        .filter(([, classes]) => !classes.split(' ').includes('font-display'))
        .map(([tone]) => tone),
    ).toStrictEqual(['bare']);
  });

  it('rounds every size of the shared button that draws a face', () => {
    const square = Object.entries(TABLE_BUTTON_CLASS_BY_SIZE).filter(
      ([size, classes]) => !['line', 'text'].includes(size) && !ROUND_ENOUGH.test(classes),
    );
    expect(square).toStrictEqual([]);
    expect(TABLE_BUTTON_CLASS_BY_TONE.link).toContain('rounded-full');
  });

  it('rounds every button and field a component draws by itself', () => {
    const square = components.flatMap(({ file, source }) =>
      ['button', 'input']
        .flatMap((tag) => listTags(source, tag))
        .filter((tag) => DRAWN_SURFACE.test(tag) && !ROUND_ENOUGH.test(tag))
        .map((tag) => `${file}: ${tag.trim()}`),
    );
    expect(square).toStrictEqual([]);
    expect(TOKENS).toMatch(/@utility field-well \{[^}]*border-radius: var\(--radius-field\);/);
  });

  it('cancels the outline of no element that draws its focus with one', () => {
    const cancelled = sources.flatMap(({ file, source }) =>
      [...listTags(source, '[A-Za-z]+'), ...(source.match(/'[^'\n]*'|`[^`]*`/g) ?? [])]
        .filter((classes) => CANCELLED_OUTLINE.test(classes) && FOCUS_OUTLINE.test(classes))
        .map((classes) => `${file}: ${classes.trim()}`),
    );
    expect(cancelled).toStrictEqual([]);
    const field = components.find(({ file }) => file === 'atoms/TextField.tsx');
    expect(field?.source).toMatch(/focus:outline-sea focus:outline-2/);
  });

  it('writes a code typed in a field in the font of the titles, and a nickname in the font of the text', () => {
    const field = components.find(({ file }) => file === 'atoms/TextField.tsx');
    expect(field?.source.match(/'[^']*font-display[^']*'.*/g)).toStrictEqual([
      expect.stringMatching(/': isCode/),
    ]);
  });

  it('writes the title of every screen in Paytone One', () => {
    const plain = components.flatMap(({ file, source }) =>
      listTags(source, 'h1')
        .filter((tag) => !/\bfont-display\b/.test(tag))
        .map((tag) => `${file}: ${tag.trim()}`),
    );
    expect(plain).toStrictEqual([]);
    expect(TOKENS).toMatch(/--font-display: 'Paytone One', 'Figtree'/);
  });

  it('writes the digits of any text in Paytone One, and the rest of it in Figtree', () => {
    expect(TOKENS).toMatch(/--font-sans: 'Paytone Digits', 'Figtree'/);
    expect(TOKENS).toMatch(
      /@font-face \{[^}]*'Paytone Digits'[^}]*paytone-one-latin-400-normal\.woff2[^}]*unicode-range: U\+30-3A;/,
    );
    expect(TOKENS).toMatch(/body \{[^}]*font-family: var\(--font-sans\);/);
  });

  it('gives digits of one width to the clocks alone, in Oxanium', () => {
    expect(TOKENS).toMatch(/--font-clock: 'Oxanium', 'Figtree'/);
    expect(TOKENS).toMatch(/@utility font-clock \{[^}]*tabular-nums;/);
    expect(TOKENS.match(/tabular-nums/g)).toHaveLength(1);
    expect(listFilesWriting(/\btabular-nums\b/)).toStrictEqual([]);
    expect(listFilesWriting(/\bfont-clock\b/)).toStrictEqual(['atoms/RunningClock.tsx']);
  });

  it('declares no colour that neither a style nor a component reads', () => {
    const colours = [...TOKENS.matchAll(/^ {2}--color-([\w-]+):/gm)].map(([, name = '']) => name);
    const unread = colours.filter(
      (name) =>
        !COLOURS_NAMED_BY_A_TEMPLATE.test(name) &&
        !TOKENS.includes(`var(--color-${name})`) &&
        !new RegExp(`(?:bg|text|border|ring|stroke|fill|color)-${name}(?![\\w-])`).test(siteCode),
    );
    expect(colours).toContain('sun');
    expect(unread).toStrictEqual([]);
  });

  it('loads the three fonts and no other, from the files that hold the range of letters of each subset', () => {
    const imports = [...TOKENS.matchAll(/@import '@fontsource\/([^']+)';/g)].map(
      ([, path]) => path,
    );
    expect(imports).toStrictEqual([
      'paytone-one/400.css',
      'oxanium/800.css',
      'figtree/400.css',
      'figtree/500.css',
      'figtree/600.css',
    ]);
  });
});
