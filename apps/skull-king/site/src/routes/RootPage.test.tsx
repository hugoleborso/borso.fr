// @vitest-environment jsdom
import type { RoundPhase } from '@domain/round.core';
import {
  findNamed,
  getNamed,
  makeFixtureGame,
  prepareStage,
  press,
} from '@site/lib/screen-stage.test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RootPage } from './RootPage';

const FAILURE = 'Quelque chose est passé par-dessus bord. Réessaie.';

const stage = prepareStage();

beforeEach(() => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
});

function openGame(phase: RoundPhase, view = ''): void {
  const game = makeFixtureGame(phase, 9);
  stage.show(<RootPage />, { game, address: `/?game=${game.joinCode}${view}` });
}

function readFailure(within: string): string | null {
  return document.querySelector(`${within} [role="alert"]`)?.textContent ?? null;
}

function holdTheNetwork(): void {
  vi.stubGlobal('fetch', () => new Promise(() => undefined));
}

// @FollowsBlueprint test-component-render
describe('RootPage without a network', () => {
  it('says on the scores that the round could not be closed', async () => {
    openGame('scoring');
    await press('Valider la manche');
    expect(getNamed('[role="tab"]', 'Classement')).not.toBeNull();
    expect(readFailure('footer')).toBe(FAILURE);
  });

  it('says on the bids that the round could not start', async () => {
    openGame('bidding');
    await press('Jouer la manche');
    expect(getNamed('button', 'Jouer la manche')).not.toBeNull();
    expect(readFailure('footer')).toBe(FAILURE);
  });

  it('says on the results that the table could not go back to the bids', async () => {
    openGame('scoring');
    await press('Revenir aux annonces');
    expect(getNamed('button', 'Valider la manche')).not.toBeNull();
    expect(readFailure('footer')).toBe(FAILURE);
  });

  it('takes the message away when the round is closed again', async () => {
    openGame('scoring');
    await press('Valider la manche');
    await press('Manche 9');
    expect(readFailure('footer')).toBe(FAILURE);
    holdTheNetwork();
    await press('Valider la manche');
    expect(readFailure('footer')).toBeNull();
  });

  it('puts a score back and says so', async () => {
    openGame('scoring');
    await press('Kraken joué');
    expect(getNamed('button', 'Kraken joué').getAttribute('aria-pressed')).toBe('false');
    expect(readFailure('footer')).toBe(FAILURE);
  });

  it('says inside the sheet that the pirate could not be changed, until it is tried again', async () => {
    openGame('bidding', '&view=invite');
    await press('Modifier Anne');
    expect(readFailure('dialog')).toBeNull();
    await press('Chapeau : suivant');
    expect(readFailure('dialog')).toBe(FAILURE);
    holdTheNetwork();
    await press('Chapeau : suivant');
    expect(readFailure('dialog')).toBeNull();
  });

  it('leaves the failure of a pirate behind when the table goes back to the bids', async () => {
    openGame('bidding', '&view=invite');
    await press('Modifier Anne');
    await press('Chapeau : suivant');
    await press('Terminé');
    await press('Manche 9');
    expect(getNamed('button', 'Jouer la manche')).not.toBeNull();
    expect(readFailure('footer')).toBeNull();
  });

  it('opens the sheet of another pirate without the failure of the first', async () => {
    openGame('bidding', '&view=invite');
    await press('Modifier Anne');
    await press('Chapeau : suivant');
    await press('Terminé');
    await press('Modifier Bart');
    expect(findNamed('button', 'Terminé')).not.toBeNull();
    expect(readFailure('dialog')).toBeNull();
  });
});
