import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const READABLE_CONTRAST = 4.5;
const SITE_FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STYLESHEET = readFileSync(resolve(SITE_FOLDER, 'src/styles/tokens.css'), 'utf8');
const PAGE_SHELL = readFileSync(resolve(SITE_FOLDER, 'index.html'), 'utf8');

const SOURCE_MODULES = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}']);
const SOURCES = Object.keys(SOURCE_MODULES)
  .map((path) =>
    relative(resolve(SITE_FOLDER, 'src'), fileURLToPath(new URL(path, import.meta.url))),
  )
  .map((path) => ({ path, content: readFileSync(resolve(SITE_FOLDER, 'src', path), 'utf8') }));

const VARIABLE_READ = /\((?:[a-z]+:)?--([\w-]+)(?=[)\s,_])/g;
const VARIABLE_SET = /--([\w-]+)['"]?\]?:/g;

const PALETTE: Partial<Record<string, string>> = Object.fromEntries(
  Array.from(STYLESHEET.matchAll(/--color-([\w-]+):\s*(#\w+);/g), (found) => [
    String(found[1]),
    String(found[2]),
  ]),
);

const PAIRS_WITH_ANOTHER_NAME: [string, string][] = [
  ['ink', 'page'],
  ['ink', 'surface'],
  ['ink-muted', 'page'],
  ['on-sheet-muted', 'sheet'],
  ['on-card-muted', 'card'],
  ['on-tab-bar-muted', 'tab-bar'],
  ['on-goal-number', 'goal'],
  ['on-goal-title', 'goal'],
  ['on-mission-done', 'sheet'],
];

function readLuminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const share = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function readContrast(first: string, second: string): number {
  const [low = 0, high = 0] = [readLuminance(first), readLuminance(second)].sort(
    (left, right) => left - right,
  );
  return (high + 0.05) / (low + 0.05);
}

function listPairs(): [string, string][] {
  const onPairs = Object.keys(PALETTE)
    .filter((name) => name.startsWith('on-') && PALETTE[name.slice(3)] !== undefined)
    .map((name): [string, string] => [name, name.slice(3)]);
  return [...onPairs, ...PAIRS_WITH_ANOTHER_NAME];
}

function listNames(content: string, pattern: RegExp): string[] {
  return Array.from(content.matchAll(pattern), (found) => String(found[1]));
}

function readBaseRule(selector: string): string | undefined {
  return new RegExp(`^  ${selector} \\{([^}]*)\\}`, 'm').exec(STYLESHEET)?.[1];
}

// @FollowsBlueprint test-pure-unit
describe('the palette', () => {
  it('keeps every text readable on its ground', () => {
    const pairs = listPairs();
    expect(pairs.length).toBeGreaterThan(40);
    const unreadable = pairs.filter(
      ([text, ground]) =>
        readContrast(String(PALETTE[text]), String(PALETTE[ground])) < READABLE_CONTRAST,
    );
    expect(unreadable).toEqual([]);
  });

  it('colours the bar of the phone like the page', () => {
    expect(PAGE_SHELL).toContain(`<meta name="theme-color" content="${String(PALETTE.page)}" />`);
  });

  it('gives the installed app a top strip iOS reads the page colour from, and nobody sees', () => {
    const [, classes = ''] = /data-top-strip[^>]*class="([^"]*)"/.exec(PAGE_SHELL) ?? [];
    expect(classes.split(' ')).toEqual(
      expect.arrayContaining([
        'hidden',
        '[@media(display-mode:standalone)]:block',
        'pinned',
        'top-0',
        'bg-page',
        'bg-clip-text',
        'pointer-events-none',
      ]),
    );
  });
});

describe('the page', () => {
  it('never scrolls itself, and holds each bar in its root', () => {
    for (const selector of [':root', 'body']) {
      expect(readBaseRule(selector)).toContain('overflow: hidden;');
    }
    expect(readBaseRule('#root')).toContain('overflow: clip;');
    expect(readBaseRule('#root')).toContain('position: relative;');
    expect(readBaseRule('#root')).toContain('height: 100svh;');
  });

  it('fixes nothing to the window but the points in flight and the unseen strip of the top, because iOS places it late after a turn', () => {
    const page = {
      path: 'index.html',
      content: PAGE_SHELL.replace(/<div\s+data-top-strip[^>]*>/, ''),
    };
    const fixing = [...SOURCES, page].filter(({ content }) =>
      /(?<![\w-])(?:fixed|pinned)(?![\w-])/.test(content),
    );
    expect(fixing.map(({ path }) => path)).toEqual(['lib/motion.setup.ts']);
  });
});

describe('the variables of the site', () => {
  it('reads none that nothing defines', () => {
    const files = [...SOURCES, { path: 'styles/tokens.css', content: STYLESHEET }];
    const known = new Set(files.flatMap(({ content }) => listNames(content, VARIABLE_SET)));
    const reads = files.flatMap(({ path, content }) =>
      listNames(content, VARIABLE_READ).map((name) => ({ path, name })),
    );
    expect(reads.length).toBeGreaterThan(100);
    expect(reads.filter(({ name }) => !known.has(name))).toEqual([]);
  });
});
