// @vitest-environment jsdom
import { switchLocale } from '@site/i18n/i18n.setup';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOARD, draw, LOBBY, STYLESHEET } from './screen-room.test-utils';

const NARROWEST = 320;
const NARROWEST_THAT_FITS = 375;

// @FollowsBlueprint test-component-render
describe('the screens that may scroll', () => {
  beforeAll(async () => {
    await switchLocale('fr');
  });

  it('lets the page scroll when a window is lower than its content', () => {
    const shell = draw(BOARD).firstElementChild;
    expect(shell?.classList.contains('min-h-dvh')).toBe(true);
    expect(shell?.className).not.toMatch(/(?:^|\s)(?:h-|max-h-|overflow-)/u);
    expect(STYLESHEET).not.toMatch(/overflow: (?:hidden|clip)/u);
    expect(STYLESHEET).not.toMatch(/\bheight: 100/u);
  });

  it('gives each player a whole line on the narrowest phone alone', () => {
    const limit = Number(/narrow \(@media \(width < (\d+)px\)\)/u.exec(STYLESHEET)?.[1]);
    expect(limit).toBeGreaterThan(NARROWEST);
    expect(limit).toBeLessThanOrEqual(NARROWEST_THAT_FITS);
    const lists = [BOARD, LOBBY].map((screen) => draw(screen).querySelector('main ul'));
    expect(lists.map((list) => list?.classList.contains('narrow:grid-cols-1'))).toEqual([
      true,
      true,
    ]);
  });
});
