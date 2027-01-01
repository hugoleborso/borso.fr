import { describe, expect, it } from 'vitest';
import { isReadableSheet, leaveRoomForOffer } from './reload-offer.core';

const less = (height: string, share: string) =>
  `calc(${height} - ${share} * var(--reload-offer-room, 0px) / 100)`;

describe('leaveRoomForOffer', () => {
  it.each([
    ['height: 100svh;', `height: ${less('100svh', '100')};`],
    ['max-height: 92.5dvh;', `max-height: ${less('92.5dvh', '92.5')};`],
    ['margin: -.5svh;', `margin: ${less('-.5svh', '-.5')};`],
    [
      '--a: min(1rem, 49svh / 39.8, 5dvh);',
      `--a: min(1rem, ${less('49svh', '49')} / 39.8, ${less('5dvh', '5')});`,
    ],
  ])('takes its share of the room out of %s', (declarations, roomy) => {
    expect(leaveRoomForOffer('.a', declarations)).toBe(roomy);
  });

  it.each([
    [
      'env(safe-area-inset-top)',
      'max(0px, env(safe-area-inset-top) - var(--reload-offer-room, 0px))',
    ],
    [
      'max(1rem, env( safe-area-inset-top, 0px))',
      'max(1rem, max(0px, env( safe-area-inset-top, 0px) - var(--reload-offer-room, 0px)))',
    ],
  ])('leaves the notch to the offer in %s', (value, roomy) => {
    expect(leaveRoomForOffer('.a', `padding-top: ${value};`)).toBe(`padding-top: ${roomy};`);
  });

  it.each([
    'height: 100vh;',
    'width: 50svw;',
    'height: var(--h-50svh);',
    'background: url("a.5dvh");',
    'margin: 3svhx;',
    'padding-bottom: env(safe-area-inset-bottom);',
  ])('leaves %s alone', (declarations) => {
    expect(leaveRoomForOffer('.a', declarations)).toBeNull();
  });

  it.each([
    ['html:has([data-reload-offer]) .pinned', true],
    ['html:has([data-reload-offer])', false],
    ['[data-reload-offer]', false],
  ])('takes nothing out of the offer itself: %s', (selector, isOfThePage) => {
    expect(leaveRoomForOffer(selector, 'height: 1svh;') !== null).toBe(isOfThePage);
  });
});

describe('isReadableSheet', () => {
  it.each([
    [null, true],
    ['https://a.fr/assets/index.css', true],
    ['https://fonts.test/a.css', false],
  ])('reads %s', (href, isReadable) => {
    expect(isReadableSheet(href, 'https://a.fr')).toBe(isReadable);
  });
});
