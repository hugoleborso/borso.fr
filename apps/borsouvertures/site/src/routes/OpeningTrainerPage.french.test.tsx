// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import {
  openApplication,
  playLineMoves,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

vi.hoisted(() => {
  window.localStorage.setItem('borsouvertures.language', 'fr');
});

// @FollowsBlueprint test-component-render
describe('the opening trainer in French', () => {
  beforeAll(async () => {
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', new IDBFactory());
    stubBoardGeometry();
    await openApplication();
  });

  it('shows the interface, the deck name and the ideas in French', async () => {
    expect(screen.getByRole('navigation', { name: 'Sections principales' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Missions du jour' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: "M'entraîner" }));
    await userEvent.click(screen.getByRole('button', { name: "Decks d'ouvertures" }));
    await userEvent.click(screen.getByRole('button', { name: 'Apprendre' }));
    expect(screen.getByText('Guidé · 1/4')).toBeTruthy();
    expect(await screen.findByText('French idea 1.')).toBeTruthy();
    await playLineMoves(['d7d5', 'e7e5', 'd5d4']);
    expect(await screen.findByText('4... Cc6', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Guidé · 4/4')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Quitter la session' }));
    expect(screen.getByRole('heading', { name: 'Contre-gambit Albin' })).toBeTruthy();
    expect(screen.getByText('0 / 2 apprises')).toBeTruthy();
  });
});
