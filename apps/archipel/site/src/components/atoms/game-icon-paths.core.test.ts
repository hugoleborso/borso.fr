import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import gameIconSet from '@iconify-json/game-icons/icons.json';
import { describe, expect, it } from 'vitest';
import { GAME_ICON_PATHS, type GameIconName } from './game-icon-paths.core';
import { listGameIconNames } from './game-icons.core';

const SINGLE_PATH_BODY = /^<path fill="currentColor" d="(?<path>[^"]*)"\/>$/u;

const PUBLISHED_BODIES: ReadonlyMap<string, string> = new Map(
  Object.entries(gameIconSet.icons).map(([name, icon]) => [name, icon.body]),
);

function readPublishedPath(name: string): string | undefined {
  const body = PUBLISHED_BODIES.get(name);
  return body === undefined ? undefined : SINGLE_PATH_BODY.exec(body)?.groups?.path;
}

function isBundledName(name: string): name is GameIconName {
  return Object.hasOwn(GAME_ICON_PATHS, name);
}

const BUNDLED_NAMES = Object.keys(GAME_ICON_PATHS).filter(isBundledName).toSorted();

const HERE = dirname(fileURLToPath(import.meta.url));
const CREDITS = readFileSync(join(HERE, '../../../../CREDITS.md'), 'utf8');
const AUTHOR_LINE = /^ {2}- \w+: (?<names>`.*`)\.$/gmu;

function listCreditedNames(): string[] {
  return [...CREDITS.matchAll(AUTHOR_LINE)]
    .flatMap((line) => line.groups?.names?.split(', ') ?? [])
    .map((name) => name.replaceAll('`', ''))
    .toSorted();
}

// @FollowsBlueprint test-pure-unit
describe('the bundled game-icons.net paths', () => {
  it('hold exactly the icons the registry names, so the bundle carries no unused glyph', () => {
    expect(BUNDLED_NAMES).toEqual(listGameIconNames());
  });

  it('are credited to their authors, each one and no other', () => {
    expect(listCreditedNames()).toEqual(BUNDLED_NAMES);
  });

  it.each(BUNDLED_NAMES)('copy %s exactly as game-icons.net publishes it', (name) => {
    expect(GAME_ICON_PATHS[name]).toBe(readPublishedPath(name));
  });

  it('reads nothing for a name the set does not publish', () => {
    expect(readPublishedPath('not-an-icon')).toBeUndefined();
  });
});
