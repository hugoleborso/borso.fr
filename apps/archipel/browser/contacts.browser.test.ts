import { describe, expect, it } from 'vitest';
import { startMain, waitUntilStill } from './browser-table.test-utils';
import { listContacts } from './contacts.test-utils';
import { startCounteredOffer, startCrossedRush } from './short-table.test-utils';
import { useStage } from './table-stage.test-utils';

const openOnPhone = useStage({ width: 375, height: 553 });
const openSideways = useStage({ width: 667, height: 375 });

// @FollowsBlueprint test-exhaustive-domain
describe('the check of every pair of parts', () => {
  it.each([
    {
      defect: 'two rows of buttons in contact',
      start: () => startMain('base', 0),
      css: '[data-testid=board-top-strip] { translate: 0 -30px }',
      named: /board-top-strip.* touches|touches board-top-strip/,
    },
    {
      defect: 'a seat that starts left of the window',
      start: () => startMain('base', 0),
      css: 'button[data-seat="0"] { translate: -30px 0 }',
      named: /^data-seat leaves the window$/,
    },
    {
      defect: 'a seat that is nowhere in the window',
      start: () => startMain('base', 0),
      css: 'button[data-seat="0"] { translate: -400px 0 }',
      named: /^data-seat leaves the window$/,
    },
    {
      defect: 'a name its tile hides whole',
      start: () => startCounteredOffer('cities', 6),
      css: '[data-answer-name] { translate: 0 -100px }',
      named: /^data-answer-name .* leaves its surface$/,
    },
    {
      defect: 'a table that ends under the window',
      start: () => startMain('base', 0),
      css: 'main { bottom: -60px !important }',
      named: /^the table leaves the window$/,
    },
    {
      defect: 'a name squeezed to one pixel',
      start: () => startMain('cities', 1),
      css: '[data-seat-name] { width: 1px }',
      named: /^data-seat-name .* touches/,
    },
    {
      defect: 'a hand that pushes the table past the window',
      start: () => startMain('base', 0),
      css: '[data-testid=hand] { translate: 0 30px }',
      named: /scrolls$/,
    },
    {
      defect: 'a name cut by the tile it is written on',
      start: () => startCounteredOffer('cities', 6),
      css: '[data-answer-name] { translate: 0 -8px }',
      named: /^data-answer-name .* leaves its surface$/,
    },
  ])('names $defect, and nothing before', async ({ start, css, named }) => {
    const table = await openOnPhone(start());
    expect(await listContacts(table.page)).toEqual([]);
    const style = await table.page.addStyleTag({ content: css });
    await waitUntilStill(table.page);
    expect(await listContacts(table.page)).toContainEqual(expect.stringMatching(named));
    await style.evaluate((element) => element.parentNode?.removeChild(element));
    await table.close();
  });
  it.each([
    {
      defect: 'an offer over the buttons under the fold',
      css: '[data-testid=rush-offer] { translate: 0 20px }',
      named: /rush-offer touches build-button/,
    },
    {
      defect: 'a seat above the top of the table',
      css: 'button[data-seat="0"] { translate: 0 -200px }',
      named: /^data-seat leaves the window$/,
    },
  ])('names $defect on a phone held sideways, wherever it is scrolled', async ({ css, named }) => {
    const table = await openSideways(startCrossedRush('cities'));
    const style = await table.page.addStyleTag({ content: css });
    for (const scrollTop of [0, 1000]) {
      await table.page.locator('main').evaluate((page, top) => page.scrollTo(0, top), scrollTop);
      await waitUntilStill(table.page);
      expect(await listContacts(table.page)).toContainEqual(expect.stringMatching(named));
    }
    await style.evaluate((element) => element.parentNode?.removeChild(element));
    await table.close();
  });
});
