// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import {
  openApplication,
  pressButton,
  selectDecksRow,
  selectExploreTab,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const EVALUATION_BAR = { name: /^Evaluation/ };

// @FollowsBlueprint test-component-render
describe('the evaluation bar across the screens', () => {
  beforeAll(() => {
    window.localStorage.clear();
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', new IDBFactory());
    stubBoardGeometry();
  });

  it('draws the evaluation bar in Explore, and never in a pass', async () => {
    await openApplication();
    await selectExploreTab();
    expect(screen.getByRole('img', EVALUATION_BAR)).toBeTruthy();

    cleanup();
    await openApplication();
    await selectDecksRow();
    await pressButton('Learn');
    expect(await screen.findByRole('heading', { name: 'Main line' })).toBeTruthy();
    expect(screen.queryByRole('img', EVALUATION_BAR)).toBeNull();
  });
});
