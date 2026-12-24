import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const COMPONENTS_DIR = dirname(fileURLToPath(import.meta.url));

const IN_GAME_SCREEN = 'organisms/GameScreen.tsx';
const GAME_BOARD = new Set([
  'organisms/Board.tsx',
  'organisms/BoardDrawing.tsx',
  'organisms/BoardFrame.tsx',
  'organisms/BoardStage.tsx',
]);

const OUTSIDE_GAME_TONES = new Set([
  'primary',
  'paper',
  'choice',
  'picked',
  'link',
  'bare',
  'danger',
]);

const RAW_BUTTON_OWNERS: Readonly<Record<string, string>> = {
  'atoms/TableButton.tsx': 'owns the shared button variants',
  'atoms/HeaderChip.tsx': 'the shared header chip',
  'atoms/DismissLayer.tsx': 'the scrim that dismisses a sheet or a popover',
  'atoms/SwitchTrack.tsx': 'the shared switch',
  'atoms/history/SegmentedTabs.tsx': 'draws its options from segment.variants',
  'molecules/SegmentedChoice.tsx': 'draws its options from segment.variants',
  'molecules/ColourChoice.tsx': 'a radio group of colours, as artboard A-invitation draws it',
  'molecules/BotSeatRow.tsx': "the seat's disc, which turns an open seat into a bot",
  'molecules/history/HistoryRow.tsx': 'a list row of artboard P-historique',
  'molecules/groups/GroupRow.tsx': 'a list row of artboard C-groupes',
  'molecules/groups/GroupGameItem.tsx': 'a list row of artboard C-groupe',
  'organisms/SettingsScreen.tsx': 'the list rows of artboard C-reglages',
  'organisms/HomeScreen.tsx': 'the profile disc of artboard A-accueil',
  'organisms/groups/GroupScreen.tsx': 'the banner of a game the group is playing',
};

const HEADER_OWNERS = new Set(['molecules/ScreenHeader.tsx', 'organisms/HomeScreen.tsx']);

const BANNED_CLASSES: readonly RegExp[] = [
  /\bshadow-button\b/,
  /\bbg-paper-row\b/,
  /\bborder-parchment-edge\/(?:40|60)\b/,
  /\bRAISED_BUTTON_CLASS_BY_TONE\b/,
  /\bsize="(?:wide|tile|round)"/,
];

function readStripped(file: string): string {
  return readFileSync(join(COMPONENTS_DIR, file), 'utf8')
    .split('\n')
    .filter((line) => !line.includes('@FollowsBlueprint'))
    .join('\n');
}

function listComponentFiles(directory = ''): readonly string[] {
  return readdirSync(join(COMPONENTS_DIR, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return listComponentFiles(path);
    return entry.name.endsWith('.tsx') && !entry.name.includes('.test.') ? [path] : [];
  });
}

function resolveImport(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@site/components/')
    ? join(COMPONENTS_DIR, specifier.slice('@site/components/'.length))
    : resolve(join(COMPONENTS_DIR, dirname(from)), specifier);
  const file = `${base}.tsx`;
  return existsSync(file) ? relative(COMPONENTS_DIR, file) : null;
}

function listImports(file: string): readonly string[] {
  const specifiers = [...readStripped(file).matchAll(/from '((?:@site\/components\/|\.)[^']+)'/g)];
  return specifiers.flatMap(([, specifier]) => {
    const found = specifier === undefined ? null : resolveImport(file, specifier);
    return found === null ? [] : [found];
  });
}

function collectOutsideGameFiles(): readonly string[] {
  const roots = listComponentFiles().filter(
    (file) =>
      file !== IN_GAME_SCREEN &&
      (file.endsWith('Screen.tsx') || readStripped(file).includes('<PageShell')),
  );
  const seen = new Set<string>();
  const pending = [...roots];
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (seen.has(file) || GAME_BOARD.has(file)) continue;
    seen.add(file);
    pending.push(...listImports(file));
  }
  return [...seen].toSorted();
}

function listOpeningTags(source: string, component: string): readonly string[] {
  return [...source.matchAll(new RegExp(`<${component}\\b`, 'g'))].map(({ index }) => {
    let depth = 0;
    for (let cursor = index; cursor < source.length; cursor += 1) {
      const character = source[cursor];
      if (character === '{') depth += 1;
      if (character === '}') depth -= 1;
      if (character === '>' && depth === 0) return source.slice(index, cursor + 1);
    }
    return source.slice(index);
  });
}

function readTones(tag: string): readonly string[] | null {
  const quoted = /\btone="([^"]+)"/.exec(tag);
  if (quoted?.[1] !== undefined) return [quoted[1]];
  const start = tag.search(/\btone=\{/);
  if (start === -1) return null;
  const opening = start + 'tone='.length;
  let depth = 0;
  let end = opening;
  do {
    if (tag[end] === '{') depth += 1;
    if (tag[end] === '}') depth -= 1;
    end += 1;
  } while (depth > 0 && end < tag.length);
  const expression = tag.slice(opening + 1, end - 1);
  if (expression === 'tone') return [...OUTSIDE_GAME_TONES];
  return [...expression.matchAll(/'([^']+)'/g)].flatMap(([, tone]) =>
    tone === undefined ? [] : [tone],
  );
}

const outsideGameFiles = collectOutsideGameFiles();

// @FollowsBlueprint test-source-invariant
describe('every screen outside the game draws its surfaces from the shared pieces', () => {
  it('reaches the screens of the three mockup pages and none of the game board', () => {
    expect(outsideGameFiles).toEqual(
      expect.arrayContaining([
        'organisms/HomeScreen.tsx',
        'organisms/LobbyScreen.tsx',
        'organisms/VictoryScreen.tsx',
        'organisms/history/GameSummaryScreen.tsx',
        'organisms/groups/GroupScreen.tsx',
        'organisms/account/AccountScreen.tsx',
        'molecules/BotSeatRow.tsx',
      ]),
    );
    expect(outsideGameFiles).not.toContain(IN_GAME_SCREEN);
    expect(outsideGameFiles.some((file) => GAME_BOARD.has(file))).toBe(false);
  });

  it.each(
    listComponentFiles().filter((file) => file !== IN_GAME_SCREEN && file.endsWith('Screen.tsx')),
  )('%s sits on the page shell', (file) => {
    expect(readStripped(file)).toContain('<PageShell');
  });

  it.each(outsideGameFiles)('%s gives every button an outside-game tone', (file) => {
    const source = readStripped(file);
    const tags = ['TableButton', 'IconButton'].flatMap((component) =>
      listOpeningTags(source, component),
    );
    const offTone = tags.filter((tag) => {
      const tones = readTones(tag);
      return (
        tones === null || tones.length === 0 || tones.some((tone) => !OUTSIDE_GAME_TONES.has(tone))
      );
    });
    expect(offTone).toStrictEqual([]);
  });

  it('draws a raw button only where a shared piece owns it', () => {
    const drawing = outsideGameFiles.filter((file) => readStripped(file).includes('<button'));
    expect(drawing.filter((file) => RAW_BUTTON_OWNERS[file] === undefined)).toStrictEqual([]);
  });

  it('draws a header only through the shared header', () => {
    const drawing = outsideGameFiles.filter((file) => readStripped(file).includes('<header'));
    expect(drawing.filter((file) => !HEADER_OWNERS.has(file))).toStrictEqual([]);
  });

  it.each(outsideGameFiles)('%s carries none of the retired surfaces', (file) => {
    const source = readStripped(file);
    expect(BANNED_CLASSES.filter((banned) => banned.test(source))).toStrictEqual([]);
  });
});

const TOKENS = readFileSync(join(COMPONENTS_DIR, '../styles/tokens.css'), 'utf8');
const AA_TEXT_CONTRAST = 4.5;
const GREEN_TEXT_BACKDROPS = ['gold-light', 'parchment-light', 'parchment-deep'] as const;

function readToken(name: string): string {
  const found = new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(TOKENS)?.[1];
  if (found === undefined) throw new Error(`no colour token ${name}`);
  return found;
}

function relativeLuminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string): number {
  const [light, dark] = [relativeLuminance(first), relativeLuminance(second)].toSorted(
    (left, right) => right - left,
  );
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

describe('green text outside the game', () => {
  it.each(GREEN_TEXT_BACKDROPS)('reads at 4.5 to 1 or more on %s', (backdrop) => {
    expect(contrast(readToken('yes-ink'), readToken(backdrop))).toBeGreaterThanOrEqual(
      AA_TEXT_CONTRAST,
    );
  });

  it('keeps the lighter green of the game for icons only, never for words', () => {
    const wordsInGameGreen = outsideGameFiles.flatMap((file) =>
      readStripped(file)
        .split('\n')
        .filter((line) => /\btext-yes(?![\w-])/.test(line) && !/aria-hidden|<GameIcon/.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(wordsInGameGreen).toStrictEqual([]);
  });
});
