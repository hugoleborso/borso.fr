import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  TABLE_BUTTON_CLASS_BY_SIZE,
  TABLE_BUTTON_CLASS_BY_TONE,
} from './atoms/table-button.variants';

const COMPONENTS_DIR = dirname(fileURLToPath(import.meta.url));
const TOKENS = readFileSync(join(COMPONENTS_DIR, '../styles/tokens.css'), 'utf8');
const ROUND_ENOUGH = /\brounded-(?:full|field|panel|tile|3xl|\[22px\])(?![\w-])/;
const DRAWN_SURFACE =
  /(?<![\w-])(?:brass-button|brass-fill|bg-(?!transparent|clip|origin)[\w-]+|border-(?:2|4|\[)|shadow-(?!none)[\w-]+)/;
const CANCELLED_OUTLINE = /(?<![\w:-])outline-(?:none|hidden)(?![\w-])/;
const FOCUS_OUTLINE = /focus[\w-]*:outline-/;
const TITLE_AND_BIG_NUMBER_OWNERS = [
  'atoms/InviteQrCode.tsx',
  'atoms/NumberTokenMark.tsx',
  'atoms/PointsCoin.tsx',
  'atoms/TextField.tsx',
  'molecules/ScreenHeader.tsx',
  'molecules/Stepper.tsx',
  'molecules/history/HistoryRow.tsx',
  'organisms/HomeScreen.tsx',
  'organisms/LobbyScreen.tsx',
  'organisms/RulesViewer.tsx',
  'organisms/VictoryScreen.tsx',
  'organisms/account/NewPasswordForm.tsx',
  'organisms/history/GameSummaryScreen.tsx',
];

const SOURCE_MODULES = import.meta.glob('./**/*.{ts,tsx}');
const sources = Object.keys(SOURCE_MODULES)
  .map((path) => path.slice('./'.length))
  .filter((file) => !file.includes('.test'))
  .map((file) => ({ file, source: readFileSync(join(COMPONENTS_DIR, file), 'utf8') }));
const components = sources.filter(({ file }) => file.endsWith('.tsx'));

function listTags(source: string, tag: string): readonly string[] {
  return source
    .split(new RegExp(`<${tag}\\b`))
    .slice(1)
    .map((rest) => rest.slice(0, rest.search(/\n\s*>|[^=]>/) + 1));
}

// @FollowsBlueprint test-source-invariant
describe('every button is a brass-rimmed round or pill, and every text is readable', () => {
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

  it('gives the brass rim to every round button that draws an ivory face', () => {
    const rimless = components.flatMap(({ file, source }) =>
      listTags(source, 'button')
        .filter((tag) => /rounded-(?:full|3xl)/.test(tag) && /\bbg-parchment/.test(tag))
        .filter((tag) => !/brass-button|border-gold/.test(tag))
        .map((tag) => `${file}: ${tag.trim()}`),
    );
    expect(rimless).toStrictEqual([]);
    for (const owner of [
      'organisms/LogStrip.tsx',
      'organisms/HomeScreen.tsx',
      'organisms/cities/ImprovementRow.tsx',
    ]) {
      const source = components.find(({ file }) => file === owner)?.source ?? '';
      expect(listTags(source, 'button').join('\n')).toMatch(/brass-button face-paper/);
    }
  });

  it('draws the rim of a chosen card in the dark ink that shows on the wood', () => {
    const card = components.find(({ file }) => file === 'atoms/CardFace.tsx');
    expect(card?.source).toMatch(/outline-ink': isRaised/);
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

  it('writes a code typed in a field in Fraunces, and a nickname in Figtree', () => {
    const field = components.find(({ file }) => file === 'atoms/TextField.tsx');
    expect(field?.source.match(/'[^']*font-display[^']*'.*/g)).toStrictEqual([
      expect.stringMatching(/': isCode/),
    ]);
  });

  it('writes the titles and the big numbers in Fraunces and everything else in Figtree', () => {
    expect(TOKENS).toMatch(/--font-display: 'Fraunces'/);
    expect(TOKENS).toMatch(/--font-sans: 'Figtree'/);
    expect(TOKENS).toMatch(/body \{[^}]*font-family: var\(--font-sans\);[^}]*tabular-nums;/);
    expect(
      components
        .filter(({ source }) => /\bfont-display\b/.test(source))
        .map(({ file }) => file)
        .toSorted(),
    ).toStrictEqual(TITLE_AND_BIG_NUMBER_OWNERS.toSorted());
  });

  it('loads the two fonts and no other, from the files that hold the range of letters of each subset', () => {
    const imports = [...TOKENS.matchAll(/@import '@fontsource\/([^']+)';/g)].map(
      ([, path]) => path,
    );
    expect(imports).toStrictEqual([
      'fraunces/600.css',
      'figtree/400.css',
      'figtree/500.css',
      'figtree/600.css',
    ]);
  });
});
