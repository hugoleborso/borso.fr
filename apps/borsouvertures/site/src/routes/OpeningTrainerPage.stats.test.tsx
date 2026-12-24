// @vitest-environment jsdom
import { deriveCalendarDay } from '@domain/calendar-day.core';
import type { ReviewEvent, ReviewOutcome } from '@domain/review-event.core';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDeck, buildExampleDocument } from '@/decks/deck.test-utils';
import { putStoredReviewEvents } from '@/review/review-event-store.adapter';
import { buildReviewEvent } from '@/review/review.test-utils';
import { openApplication, readCount, stubDecksFetch } from './trainer-page.test-utils';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const LOADED_AT = Date.now();

function buildReviewDaysAgo(
  sequence: number,
  cardId: string,
  daysAgo: number,
  outcome: ReviewOutcome,
): ReviewEvent {
  const reviewedAt = new Date(LOADED_AT - daysAgo * MILLISECONDS_PER_DAY);
  return buildReviewEvent(sequence, cardId, reviewedAt.toISOString(), outcome, {
    calendarDay: deriveCalendarDay(reviewedAt, -reviewedAt.getTimezoneOffset()),
  });
}

// @FollowsBlueprint test-component-render
describe('the opening trainer, loaded over a card recalled when it came due', () => {
  beforeAll(async () => {
    const [firstCard, secondCard] = buildExampleDeck().cards;
    if (firstCard === undefined || secondCard === undefined) throw new Error('two cards');
    const factory = new IDBFactory();
    await putStoredReviewEvents(factory, [buildReviewDaysAgo(1, firstCard.cardId, 4, 'recalled')]);
    await putStoredReviewEvents(factory, [buildReviewDaysAgo(2, firstCard.cardId, 1, 'recalled')]);
    await putStoredReviewEvents(factory, [buildReviewDaysAgo(3, secondCard.cardId, 1, 'missed')]);
    window.localStorage.clear();
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', factory);
  });

  beforeEach(async () => {
    await openApplication();
  });

  it('opens Progress from the tab bar, with the level, the points and the streak', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Progress' }));
    expect(await screen.findByRole('heading', { name: 'Progress' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Progress' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Openings',
      'Skills',
      'Memory',
      'Level',
    ]);
    expect(screen.getByRole('tab', { name: 'Openings' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    const [everyOpening] = within(screen.getByRole('list')).getAllByRole('listitem');
    if (everyOpening === undefined) throw new Error('a first row');
    within(everyOpening).getByRole('heading', { name: 'All openings' });
    within(everyOpening).getByRole('button', { name: 'Add my games' });
    expect(screen.queryByRole('progressbar')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Level' }));
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByRole('progressbar', { name: 'Level 1, Pawn' })).toBeTruthy();
    expect(screen.getByText('50 points to the next level')).toBeTruthy();
    expect(readCount('Points in all')).toBe('10');
    expect(readCount('Streak')).toBe('0 days');
  });

  it('shows one measure of memory at a time: the retention, 12 weeks per deck, the accuracy', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Progress' }));
    await userEvent.click(await screen.findByRole('tab', { name: 'Memory' }));
    const measure = screen.getByRole('combobox', { name: 'Measure' });
    screen.getByRole('list', { name: 'Retention, last 30 days' });
    expect(screen.getByText('100% · due reviews recalled: 1/1')).toBeTruthy();

    await userEvent.selectOptions(measure, 'Retention by week');
    screen.getByRole('list', { name: 'Retention by week' });
    expect(screen.queryByText('100% · due reviews recalled: 1/1')).toBeNull();
    expect(
      screen.getAllByRole('img', { name: /^Week of \d{4}-\d{2}-\d{2}: no due review$/ }),
    ).toHaveLength(11);
    expect(
      screen.getByRole('img', {
        name: /^Week of \d{4}-\d{2}-\d{2}: 100%, due reviews recalled: 1\/1$/,
      }),
    ).toBeTruthy();
    expect(screen.getByText('11 weeks ago')).toBeTruthy();
    expect(screen.getByText('This week')).toBeTruthy();

    await userEvent.selectOptions(measure, 'Accuracy per deck');
    screen.getByRole('list', { name: 'Accuracy per deck' });
    expect(screen.queryByText('This week')).toBeNull();
    expect(screen.getByText('67% · reviews recalled: 2/3')).toBeTruthy();
  });
});
