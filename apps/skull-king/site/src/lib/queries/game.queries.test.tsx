// @vitest-environment jsdom
import { NO_BONUS } from '@domain/scoring.core';
import { describe, expect, it } from 'vitest';
import { addBonus } from '../bonus-count.core';
import type { GameView } from '../game-view.core';
import {
  holdWrites,
  makeFixtureGame,
  prepareStage,
  press,
  refuseWrite,
} from '../screen-stage.test-utils';
import { useChangePlayer, useGame, useWriteRefusal, useWriteEntry } from './game.queries';

const stage = prepareStage();

function makeGame(revision: number, loot: number): GameView {
  const game = makeFixtureGame('scoring', 1);
  const rounds = game.rounds.map((round) => ({
    ...round,
    entries: round.entries.map((entry) => ({ ...entry, bonuses: { ...NO_BONUS, loot } })),
  }));
  return { ...game, revision, rounds };
}

function WriteProbe() {
  const bonuses = useGame('BRIG').data?.rounds[0]?.entries[0]?.bonuses ?? NO_BONUS;
  const writeEntry = useWriteEntry('BRIG');
  const changePlayer = useChangePlayer('BRIG');
  const refusal = useWriteRefusal('BRIG');
  return (
    <>
      <button
        type="button"
        onClick={() => {
          writeEntry.mutate({
            roundNumber: 1,
            playerId: 'p0',
            edit: addBonus(bonuses, 'loot', false),
          });
        }}
      >
        loot
      </button>
      <button
        type="button"
        onClick={() => {
          changePlayer.mutate({ playerId: 'p0', edit: { name: 'Zoe', seen: { name: 'Anne' } } });
        }}
      >
        rename
      </button>
      <output>{`${String(bonuses.loot)} loot, ${refusal.failure?.message ?? 'no refusal'}`}</output>
    </>
  );
}

const readShown = () => document.querySelector('output')?.textContent;

// @FollowsBlueprint test-query-hook
describe('useOptimisticGameWrite', () => {
  it('keeps the refusal of a tap behind a later accepted one, until the next tap', async () => {
    stage.show(<WriteProbe />, { game: makeGame(1, 0) });
    const network = holdWrites();
    await press('loot');
    await press('loot');
    expect(readShown()).toBe('2 loot, no refusal');

    await network.answerWrite(0, refuseWrite('bonus-changed'));
    await network.answerWrite(1, Response.json({ game: makeGame(3, 2) }));
    expect(readShown()).toBe('2 loot, bonus-changed');
    expect(network.countReads()).toBe(1);

    await press('loot');
    expect(readShown()).toBe('2 loot, no refusal');
  });

  it('shows the count of another phone once two taps of its own are answered', async () => {
    stage.show(<WriteProbe />, { game: makeGame(1, 0) });
    const network = holdWrites();
    await press('loot');
    await press('loot');
    await network.answerWrite(0, Response.json({ game: makeGame(2, 1) }));
    await network.answerWrite(1, Response.json({ game: makeGame(3, 2) }));
    await press('rename');
    await network.answerWrite(2, Response.json({ game: makeGame(5, 0) }));

    expect(readShown()).toBe('0 loot, no refusal');
  });

  it('reads the game again when a player change is refused, and keeps its refusal', async () => {
    stage.show(<WriteProbe />, { game: makeGame(1, 0) });
    const network = holdWrites();
    await press('rename');
    await network.answerWrite(0, refuseWrite('player-changed'));

    expect(readShown()).toBe('0 loot, player-changed');
    expect(network.countReads()).toBe(1);
  });
});
