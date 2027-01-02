// @vitest-environment jsdom
import { suggestAvatar } from '@domain/pirate-avatar.core';
import type { RoundPhase } from '@domain/round.core';
import {
  findNamed,
  getNamed,
  holdWrites,
  makeFixtureGame,
  prepareStage,
  press,
  refuseWrite,
} from '@site/lib/screen-stage.test-utils';
import type { GameView } from '@site/lib/game-view.core';
import { gameKeys } from '@site/lib/queries/game.queries';
import { useQueryClient } from '@tanstack/react-query';
import { act } from 'react';
import { Link } from 'react-router-dom';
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

function renameAnne(game: GameView, name: string): GameView {
  return {
    ...game,
    players: game.players.map((player) => (player.name === 'Anne' ? { ...player, name } : player)),
  };
}

interface OtherPhoneProps {
  readonly phase: RoundPhase;
  readonly round: number;
  readonly newName?: string;
}

function OtherPhone({ phase, round, newName = 'Anne' }: OtherPhoneProps) {
  const queryClient = useQueryClient();
  const game = renameAnne(makeFixtureGame(phase, round), newName);
  return (
    <button
      type="button"
      onClick={() => {
        queryClient.setQueryData(gameKeys.detail(game.joinCode), { server: game, pending: [] });
      }}
    >
      {`${phase} ${round}`}
    </button>
  );
}

function readFailure(within: string): string | null {
  return document.querySelector(`${within} [role="alert"]`)?.textContent ?? null;
}

function holdTheNetwork(): void {
  vi.stubGlobal('fetch', () => new Promise(() => undefined));
}

function drawPirate(): string {
  return document.querySelector('dialog .porthole')?.innerHTML ?? '';
}

function readTypedName(): string | undefined {
  return document.querySelector<HTMLInputElement>('dialog input')?.value;
}

function renamePirate(...names: readonly string[]): Promise<void> {
  const field = document.querySelector<HTMLInputElement>('dialog input');
  if (field === null) throw new Error('no pirate is open');
  return act(async () => {
    field.focus();
    names.forEach((name) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, name);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await Promise.resolve();
    field.blur();
  });
}

function follow(link: string): void {
  act(() => {
    getNamed('a', link).click();
  });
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

  it('takes the message away for good when another phone closes the round, until the next refusal', async () => {
    const game = makeFixtureGame('scoring', 9);
    stage.show(
      <>
        <RootPage />
        <OtherPhone phase="bidding" round={10} />
        <OtherPhone phase="scoring" round={9} />
      </>,
      { game, address: `/?game=${game.joinCode}` },
    );
    await press('Valider la manche');
    expect(readFailure('footer')).toBe(FAILURE);
    await press('bidding 10');
    expect(readFailure('footer')).toBeNull();
    await press('scoring 9');
    expect(readFailure('footer')).toBeNull();
    await press('Manche 9');
    await press('Valider la manche');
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

  it('leaves the failure of a score on the results when the scores are opened', async () => {
    openGame('scoring');
    await press('Kraken joué');
    expect(readFailure('footer')).toBe(FAILURE);
    await press('Scores');
    expect(getNamed('[role="tab"]', 'Classement')).not.toBeNull();
    expect(readFailure('footer')).toBeNull();
  });

  it('keeps the failure of a correction on the scores once its sheet is closed, until the next tap', async () => {
    openGame('scoring', '&view=scores');
    await press('Manches');
    act(() => {
      document.querySelector<HTMLElement>('[data-score-cell]')?.click();
    });
    await press('Kraken joué');
    expect(readFailure('dialog')).toBe(FAILURE);
    await press('Terminé');
    expect(document.querySelector('dialog')).toBeNull();
    expect(readFailure('footer')).toBe(FAILURE);
    await press('Manche 9');
    expect(readFailure('footer')).toBeNull();
  });

  it('says on the scores that a card tapped just before the round was closed is refused', async () => {
    openGame('scoring');
    const network = holdWrites();
    await press('Butin, 0, toucher pour ajouter');
    await press('Valider la manche');
    expect(readFailure('footer')).toBeNull();
    await network.answerWrite(0, refuseWrite('bonus-changed'));
    await network.answerWrite(1, Response.json({ game: makeFixtureGame('bidding', 10) }));
    expect(getNamed('button', 'Manche 10')).not.toBeNull();
    expect(readFailure('footer')).toBe('Anne, butin ×1 : trop tard');
  });

  it('forgets a refused round move once the game was left for home', async () => {
    const game = makeFixtureGame('scoring', 9);
    const address = `/?game=${game.joinCode}`;
    stage.show(
      <>
        <RootPage />
        <Link to="/">accueil</Link>
        <Link to={`${address}&view=scores`}>partie</Link>
      </>,
      { game, address },
    );
    await press('Valider la manche');
    expect(readFailure('footer')).toBe(FAILURE);
    follow('accueil');
    expect(document.querySelector('h1')?.textContent).toBe('Skull King');
    follow('partie');
    expect(getNamed('[role="tab"]', 'Classement')).not.toBeNull();
    expect(readFailure('footer')).toBeNull();
  });

  it('draws again the pirate the table keeps once a change is refused, and keeps the message', async () => {
    openGame('bidding', '&view=invite');
    await press('Modifier Anne');
    const kept = drawPirate();
    await press('Chapeau : suivant');
    expect(drawPirate()).toBe(kept);
    expect(readFailure('dialog')).toBe(FAILURE);
    holdTheNetwork();
    await press('Chapeau : suivant');
    expect(drawPirate()).not.toBe(kept);
  });

  it('puts back the name the table keeps once a new one is refused', async () => {
    openGame('bidding', '&view=invite');
    await press('Modifier Anne');
    await renamePirate('Zoé');
    await press('Couleurs');
    expect(readFailure('dialog')).toBe(FAILURE);
    expect(readTypedName()).toBe('Anne');
  });

  it('keeps drawing a pirate still on its way when the change before it is refused', async () => {
    const refusals: (() => void)[] = [];
    vi.stubGlobal(
      'fetch',
      () =>
        new Promise((_resolve, reject) => {
          refusals.push(() => {
            reject(new TypeError('Failed to fetch'));
          });
        }),
    );
    openGame('bidding', '&view=invite');
    await press('Modifier Anne');
    await press('Chapeau : suivant');
    await press('Chapeau : suivant');
    const latest = drawPirate();
    refusals.forEach((refuse) => {
      refuse();
    });
    await vi.waitFor(async () => {
      await act(async () => {
        await Promise.resolve();
      });
      expect(readFailure('dialog')).toBe(FAILURE);
    });
    expect(refusals.length).toBeGreaterThan(1);
    expect(drawPirate()).toBe(latest);
  });

  it('writes only the field changed with what its author saw, and tells of a refusal behind a later change', async () => {
    openGame('bidding', '&view=invite');
    const network = holdWrites();
    await press('Modifier Anne');
    await press('Couleurs');
    await press('Ciel');
    await press('Glace');
    await renamePirate('Zoé');
    await network.answerWrite(0, refuseWrite('player-changed'));
    await network.answerWrite(1, refuseWrite('player-changed'));
    const game = makeFixtureGame('bidding', 9);
    await network.answerWrite(2, Response.json({ game }));

    const seen = { name: 'Anne', color: 'gold', avatar: suggestAvatar(0) };
    expect(network.writes.map((write) => write.body)).toEqual([
      { color: 'sky', seen },
      { color: 'ice', seen: { ...seen, color: 'sky' } },
      { name: 'Zoé', seen: { ...seen, color: 'ice' } },
    ]);
    expect(readFailure('dialog')).toBe('Anne, glace : trop tard');
  });

  it('shows what another phone changed once its own change is stored, and writes the next one from it', async () => {
    openGame('bidding', '&view=invite');
    const network = holdWrites();
    await press('Modifier Anne');
    await press('Couleurs');
    await press('Ciel');
    const renamed = renameAnne(makeFixtureGame('bidding', 9), 'Anna');
    const players = renamed.players.map((player) =>
      player.name === 'Anna' ? { ...player, color: 'sky' } : player,
    );
    await network.answerWrite(0, Response.json({ game: { ...renamed, players, revision: 2 } }));
    expect(readTypedName()).toBe('Anna');

    await press('Glace');
    expect(network.writes[1]?.body).toEqual({
      color: 'ice',
      seen: { name: 'Anna', color: 'sky', avatar: suggestAvatar(0) },
    });
  });

  it.each([
    ['put back', 'Anne'],
    ['emptied', ''],
  ])('shows the name another phone gave over a name typed and %s', async (_case, typed) => {
    openGame('bidding', '&view=invite');
    const network = holdWrites();
    await press('Modifier Anne');
    await renamePirate('Annex', typed);
    expect(readTypedName()).toBe('Anne');
    await press('Couleurs');
    await press('Ciel');
    const game = { ...renameAnne(makeFixtureGame('bidding', 9), 'Anna'), revision: 2 };
    await network.answerWrite(0, Response.json({ game }));
    expect(readTypedName()).toBe('Anna');

    await renamePirate('Zoé');
    expect(network.writes[1]?.body).toMatchObject({ name: 'Zoé', seen: { name: 'Anna' } });
  });

  it('shows what another phone changed after a tap on the colour already worn', async () => {
    const game = makeFixtureGame('bidding', 9);
    stage.show(
      <>
        <RootPage />
        <OtherPhone phase="bidding" round={9} newName="Anna" />
      </>,
      { game, address: `/?game=${game.joinCode}&view=invite` },
    );
    await press('Modifier Anne');
    await press('Couleurs');
    await press('Or');
    await press('bidding 9');
    expect(readTypedName()).toBe('Anna');
  });

  it('tells on the bids of a new name refused after the table left the invitation', async () => {
    openGame('bidding', '&view=invite');
    const network = holdWrites();
    await press('Modifier Anne');
    await renamePirate('Zoé');
    await press('Terminé');
    await press('Manche 9');
    await network.answerWrite(0, refuseWrite('player-changed'));

    expect(getNamed('button', 'Jouer la manche')).not.toBeNull();
    expect(readFailure('footer')).toBe('Anne → Zoé : trop tard');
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
