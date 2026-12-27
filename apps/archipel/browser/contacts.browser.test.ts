import { describe, expect, it } from 'vitest';
import { startMain, waitUntilStill } from './browser-table.test-utils';
import { listContacts } from './contacts.test-utils';
import { startCounteredOffer } from './short-table.test-utils';
import { useStage } from './table-stage.test-utils';

const openStage = useStage({ width: 375, height: 553 });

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
    const table = await openStage(start());
    expect(await listContacts(table.page)).toEqual([]);
    const style = await table.page.addStyleTag({ content: css });
    await waitUntilStill(table.page);
    expect(await listContacts(table.page)).toContainEqual(expect.stringMatching(named));
    await style.evaluate((element) => element.parentNode?.removeChild(element));
    await table.close();
  });
});
