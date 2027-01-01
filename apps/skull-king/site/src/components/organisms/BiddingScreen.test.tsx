// @vitest-environment jsdom
import {
  getNamed,
  holdWrites,
  makeFixtureGame,
  prepareStage,
  press,
} from '@site/lib/screen-stage.test-utils';
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BiddingScreen } from './BiddingScreen';

const stage = prepareStage();

beforeEach(() => {
  const game = makeFixtureGame('bidding', 9);
  stage.show(
    <BiddingScreen game={game} moveFailure={null} onMovePhase={vi.fn()} onScores={vi.fn()} />,
    { game },
  );
});

async function bidOneMore(name: string): Promise<void> {
  await act(async () => {
    getNamed('[role="group"]', `Annonce de ${name}`)
      .querySelector<HTMLButtonElement>('button[aria-label="Un de plus"]')
      ?.click();
  });
}

describe('BiddingScreen', () => {
  it('lists one row per player and scrolls nothing else', () => {
    const list = getNamed('[role="group"]', 'Annonce de Anne').closest('ul');
    expect(list?.className).toContain('overflow-y-auto');
    expect(list?.children).toHaveLength(8);
    expect(document.querySelector('footer')?.className).not.toContain('sticky');
  });

  it('writes each bid with the latest one this phone holds', async () => {
    const network = holdWrites();
    await bidOneMore('Hugo');
    await bidOneMore('Hugo');
    await network.answerWrite(0, Response.json({ game: makeFixtureGame('bidding', 9) }));

    expect(network.writes.map((write) => write.body)).toEqual([
      { bid: 1, seen: { bid: 0 } },
      { bid: 2, seen: { bid: 1 } },
    ]);
  });

  it('shows a refused bid in the footer, outside the list', async () => {
    const last = getNamed('[role="group"]', 'Annonce de Hugo');
    last.querySelector<HTMLButtonElement>('button[aria-label="Un de plus"]')?.click();
    await press('Jouer la manche');

    expect(document.querySelector('footer [role="alert"]')).not.toBeNull();
    expect(document.querySelector('ul [role="alert"]')).toBeNull();
  });
});
