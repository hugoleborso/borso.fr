import { REACTIONS } from '@domain/views/live-message.types';
import { BOT_LEVELS, BOT_STYLES } from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import { GAME_ICON_PATHS } from './game-icon-paths.core';
import { LUCIDE_ICON_NAMES } from './game-icons.core';
import { TABLE_ICON_OF_CONCEPT } from './table-icons.core';

function isDrawable(set: string, name: string): boolean {
  const lucide: readonly string[] = LUCIDE_ICON_NAMES;
  return set === 'lucide' ? lucide.includes(name) : name in GAME_ICON_PATHS;
}

// @FollowsBlueprint test-pure-unit
describe('TABLE_ICON_OF_CONCEPT', () => {
  it('points every table concept at a glyph the registry can draw', () => {
    expect(
      Object.values(TABLE_ICON_OF_CONCEPT).every((source) => isDrawable(source.set, source.name)),
    ).toBe(true);
  });

  it('draws each reaction, bot level and bot style', () => {
    const concepts: readonly string[] = Object.keys(TABLE_ICON_OF_CONCEPT);
    const expected = [
      ...REACTIONS.map((reaction) => `reaction.${reaction}`),
      ...BOT_LEVELS.map((level) => `bot-level.${level}`),
      ...BOT_STYLES.map((style) => `bot-style.${style}`),
    ];
    expect(expected.every((concept) => concepts.includes(concept))).toBe(true);
  });

  it('draws the six die faces', () => {
    const faces = [1, 2, 3, 4, 5, 6] as const;
    expect(faces.map((face) => TABLE_ICON_OF_CONCEPT[`die.${face}`].set)).toHaveLength(
      faces.length,
    );
  });
});
