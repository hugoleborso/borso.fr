// @vitest-environment jsdom
import { CreateGameForm } from '@site/components/organisms/CreateGameForm';
import { RulesPanel } from '@site/components/organisms/RulesPanel';
import { switchLocale } from '@site/i18n/i18n.setup';
import { CreateGamePage } from '@site/routes/CreateGamePage';
import {
  measureClassLength,
  readShortWindowLimit,
} from '@borso/shared/styles/class-length.test-utils';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { BOARD, draw, LOBBY, STYLESHEET } from './screen-room.test-utils';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const SAFARI = 540;
const PHONE = 667;
const COMPUTER = 720;
const BORDERS = 6;
const SMALLEST_TAP_TARGET = 44;
const SMALLEST_TEXT = 11;
const LINE = 16;
const TINY_LINE = 16.5;
const ROOT_FONT = 16;
const HINT_LINE = 12;
const BID_HINT = 14;

const isShort = (height: number) => height < readShortWindowLimit(STYLESHEET);

function openRuler(page: HTMLElement, height: number) {
  const measure = (selector: string, utility: string): number => {
    const found = page.querySelector(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return measureClassLength(found.getAttribute('class') ?? '', utility, isShort(height));
  };
  const measureBox = (selector: string, content: number) =>
    BORDERS + 2 * measure(selector, 'py') + content;
  const shell =
    measure('header', 'pt') + SMALLEST_TAP_TARGET + measure('main', 'pt') + measure('main', 'pb');
  const lines = isShort(height) ? 1 : 2;
  const failure = measureBox('[role="alert"]', lines * measure('[role="alert"]', 'text'));
  return { measure, measureBox, shell, failure };
}

function measureFullBid(height: number): number {
  const { measure, measureBox, shell, failure } = openRuler(draw(BOARD), height);
  const crate = isShort(height) ? 40 : 41.75;
  const hint = BID_HINT;
  const title = 13.75;
  const story = isShort(height) ? 33.75 : 40.75;
  const pageGap = 8;
  const rowGap = 4;
  const freeGaps = isShort(height) ? 5 * measure('main span.hidden', 'min-h') : 0;
  const fixedGaps = isShort(height) ? 0 : pageGap + 4 * 6;
  return (
    shell +
    failure +
    measureBox('main section', crate) +
    measureBox('#amount', measure('#amount', 'text')) +
    hint +
    measure('main form button', 'min-h') +
    measure('main form button[type="submit"]', 'min-h') +
    title +
    measure('main h2', 'mb') +
    4 * measureBox('main li', story) +
    3 * rowGap +
    freeGaps +
    fixedGaps
  );
}

function measureRefusedCreation(height: number): number {
  const { measure, measureBox, shell, failure } = openRuler(draw(<CreateGamePage />), height);
  const fieldsets = 4;
  return (
    shell +
    failure +
    measure('main h1', 'text') +
    2 * measure('main div:has(> h1)', 'gap') +
    5 * measure('main form', 'gap') +
    LINE +
    measure('main form div > label', 'mb') +
    measureBox('#nickname', measure('#nickname', 'text')) +
    LINE +
    fieldsets * (LINE + SMALLEST_TAP_TARGET + measure('main legend', 'mb')) +
    measure('main form > button', 'min-h')
  );
}

function measureFullLobby(height: number): number {
  const { measure, measureBox, shell, failure } = openRuler(draw(LOBBY), height);
  const pageGap = 8;
  const gap = 6;
  const rowGap = 4;
  const heading = 28;
  const face = 32;
  return (
    shell +
    failure +
    pageGap +
    measureBox('main section', TINY_LINE + measure('main section p:last-child span', 'text')) +
    measure('main button', 'min-h') +
    TINY_LINE +
    heading +
    4 * measureBox('main li', face) +
    3 * rowGap +
    LINE +
    4 * gap +
    measure('main div > div:last-child > button', 'min-h')
  );
}

// @FollowsBlueprint test-component-render
describe('a small phone in Safari, its bars shown', () => {
  beforeAll(async () => {
    await switchLocale('fr');
  });

  it.each([
    ['a refused bid over the results of eight players', measureFullBid],
    ['a creation refused with an empty name', measureRefusedCreation],
    ['a full waiting room with a failure', measureFullLobby],
  ])('holds %s', (_screen, measureHeight) => {
    expect(measureHeight(SAFARI)).toBeLessThanOrEqual(SAFARI);
    expect(measureHeight(PHONE)).toBeLessThanOrEqual(PHONE);
  });

  it('spends one tight line on the reason a bid is refused', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const page = document.createElement('div');
    document.body.append(page);
    const root = createRoot(page);
    await act(async () => root.render(BOARD));
    const field = page.querySelector<HTMLInputElement>('#amount');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        field,
        '1000',
      );
      field?.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const hint = page.querySelector('#amount + p')?.className ?? '';
    await act(async () => root.unmount());
    page.remove();
    vi.unstubAllGlobals();
    expect(hint).toContain('text-xs leading-none');
    expect(measureClassLength(hint, 'mt', false) + HINT_LINE).toBeLessThanOrEqual(BID_HINT);
  });

  it('holds the rules above the way back', () => {
    const { measure, measureBox, shell } = openRuler(
      draw(<RulesPanel winningScore={200} />),
      SAFARI,
    );
    const title = 28;
    const lines = 19 * 13 * 1.375;
    const wayBack = 48;
    const pageGap = 8;
    const height =
      shell +
      measureBox('main section', title + lines) +
      measure('main ol', 'mt') +
      8 * measure('main ol', 'space-y') +
      pageGap +
      wayBack;
    expect(height).toBeLessThanOrEqual(SAFARI);
  });

  it('shares the room left between the blocks of a bid', () => {
    const page = draw(BOARD);
    const { measure } = openRuler(page, SAFARI);
    const buttonShadow = 4;
    const blocks = [...page.querySelectorAll('main section, #amount, form > .grid, form > .flex')];
    const gaps = [...page.querySelectorAll('main span.hidden')];
    expect(blocks).toHaveLength(5);
    expect(gaps).toHaveLength(5);
    expect(gaps.every((gap) => gap.classList.contains('flex-1'))).toBe(true);
    expect(measure('main span.hidden', 'min-h')).toBeGreaterThan(buttonShadow);
  });

  it('keeps the badge of a round clear of the name under it and of the title over it', () => {
    const { measure } = openRuler(draw(BOARD), SAFARI);
    const badge = 'main li > .rounded-pill';
    const frame = 3;
    const badgeBorders = 4;
    const rise = measure(badge, '-top');
    const nameTop = measure('main li', 'py') + (33.75 - 31.25) / 2;
    const letterTop = 3;
    expect(measure(badge, 'leading') + badgeBorders - rise).toBeLessThan(nameTop + letterTop);
    expect(rise - frame).toBeLessThan(measure('main h2', 'mb'));
  });

  it('keeps each button and choice as high as a thumb', () => {
    const form = <CreateGameForm submitting={false} onSubmit={vi.fn()} />;
    const heights = [BOARD, form].flatMap((screen) =>
      [...draw(screen).querySelectorAll('main button, fieldset label')].map((control) => {
        const names = control.getAttribute('class') ?? '';
        return measureClassLength(names, /\bmin-h-/u.test(names) ? 'min-h' : 'h', true);
      }),
    );
    expect(heights.length).toBeGreaterThan(20);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(SMALLEST_TAP_TARGET);
  });

  it('writes no text smaller than eleven pixels', () => {
    const markup = draw([BOARD, LOBBY]).innerHTML;
    const sizes = [
      ...markup.matchAll(/text-\[(?<rems>[\d.]+)rem\]/gu),
      ...STYLESHEET.matchAll(/--text-tiny: (?<rems>[\d.]+)rem/gu),
    ].map(({ groups }) => Number(groups?.rems) * ROOT_FONT);
    expect(markup).toContain('text-tiny');
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(SMALLEST_TEXT);
  });

  it('takes nothing from a taller phone or a computer', () => {
    expect([PHONE, COMPUTER].map(isShort)).toEqual([false, false]);
  });
});
