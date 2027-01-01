import { describe, expect, it } from 'vitest';
import { GAME_ICON_PATHS } from './game-icon-paths.core';
import {
  ICON_OF_CONCEPT,
  isLucideSource,
  LUCIDE_ICON_NAMES,
  listGameIconNames,
} from './game-icons.core';

// @FollowsBlueprint test-pure-unit
describe('listGameIconNames', () => {
  it('lists each game-icons.net glyph the registry names once, in order', () => {
    const names = listGameIconNames();
    expect(names).toEqual([...new Set(names)].toSorted());
    expect(names).toContain('pine-tree');
    expect(names).toContain('ram-profile');
  });

  it('leaves out the Lucide glyphs, so each name has a drawing of ours', () => {
    const names: readonly string[] = listGameIconNames();
    expect(names).not.toContain('check');
    expect(names.filter((name) => !Object.hasOwn(GAME_ICON_PATHS, name))).toEqual([]);
  });
});

describe('ICON_OF_CONCEPT', () => {
  it('draws every resource from game-icons.net', () => {
    expect(ICON_OF_CONCEPT['resource.wood']).toEqual({ set: 'game-icons', name: 'pine-tree' });
    expect(ICON_OF_CONCEPT['resource.ore']).toEqual({ set: 'game-icons', name: 'ore' });
  });

  it('uses every Lucide glyph it imports', () => {
    const used = new Set(
      Object.values(ICON_OF_CONCEPT).flatMap((source) =>
        source.set === 'lucide' ? [source.name] : [],
      ),
    );
    expect([...used].toSorted()).toEqual([...LUCIDE_ICON_NAMES]);
  });
});

describe('isLucideSource', () => {
  it('tells a Lucide glyph from a game-icons.net one', () => {
    expect(isLucideSource({ set: 'lucide', name: 'check' })).toBe(true);
    expect(isLucideSource({ set: 'game-icons', name: 'ore' })).toBe(false);
  });
});
