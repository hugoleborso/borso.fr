import { describe, expect, it } from 'vitest';
import { SHIPPED_TEXTS } from './shipped-texts.test-utils';

const BREAKABLE_SPACE = /[^\S\u00A0\u202F](?=[%:;?!»])|(?<=«)[^\S\u00A0\u202F]/u;

// @FollowsBlueprint test-pure-unit
describe('the spaces of the shipped French texts', () => {
  it.each(SHIPPED_TEXTS)('never part a sign from its word over two lines in %s', (_, readTexts) => {
    const texts = readTexts().filter(({ language }) => language === 'fr');
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.map(({ text }) => text).filter((text) => BREAKABLE_SPACE.test(text))).toEqual([]);
  });

  it.each(['48 %', 'Lui : oui', 'un ; deux', 'Où ?', 'Né !', '« oui\u00A0»', '«\u00A0oui »'])(
    'finds the ordinary space of "%s"',
    (text) => {
      expect(BREAKABLE_SPACE.test(text)).toBe(true);
      expect(BREAKABLE_SPACE.test(text.replaceAll(' ', '\u00A0'))).toBe(false);
    },
  );
});
