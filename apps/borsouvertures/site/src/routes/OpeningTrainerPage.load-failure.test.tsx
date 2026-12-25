// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import {
  openApplication,
  selectDecksRow,
  selectExploreTab,
  stubDecksFetch,
} from './trainer-page.test-utils';

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  browserTracingIntegration: vi.fn(),
}));

vi.mock('@sentry/react', () => sentry);

// @FollowsBlueprint test-component-render
describe('the opening trainer when the deck file does not parse', () => {
  beforeAll(async () => {
    window.localStorage.clear();
    stubDecksFetch({ version: 1, decks: [{ id: 'vienna-game' }] });
    vi.stubGlobal('indexedDB', new IDBFactory());
    await openApplication();
  });

  it('shows the failure, reports the deck and keeps Explore', async () => {
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load the decks");
    expect(sentry.captureException).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'DeckContentInvalidError' }),
      { tags: { deckId: 'vienna-game' } },
    );
    await selectDecksRow();
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load the decks");
    await selectExploreTab();
    expect(screen.getByRole('region', { name: 'Explore' })).toBeTruthy();
  });
});
