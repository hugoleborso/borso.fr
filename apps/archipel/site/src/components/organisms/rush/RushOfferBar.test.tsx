// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { cleanup, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import type { ComponentProps } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { RushOfferBar } from './RushOfferBar';

function barProps(
  change: Partial<ComponentProps<typeof RushOfferBar>>,
): ComponentProps<typeof RushOfferBar> {
  return {
    offer: {
      id: 1,
      from: 1,
      recipients: [0],
      give: { wood: 2 },
      receive: { ore: 3 },
      answers: [],
      expiresAt: null,
    },
    offerCount: 1,
    proposer: { name: 'Ada', colour: 'blue', isBot: false },
    isSending: false,
    canAccept: true,
    onAnswer: vi.fn(),
    ...change,
  };
}

const readSide = (side: string) =>
  [...document.querySelectorAll(`[data-offer-side=${side}] [data-card]`)].map(
    (card) => `${card.getAttribute('data-card')} ${card.textContent}`,
  );

const countPictures = () => document.querySelectorAll('[data-card=wood] > .rounded-card').length;

// @FollowsBlueprint test-component-render
describe('RushOfferBar', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });
  afterEach(cleanup);

  it('draws what the player gets, then what he gives, and speaks both with the name', () => {
    render(<RushOfferBar {...barProps({})} />);
    expect(readSide('give')).toEqual(['wood 2']);
    expect(readSide('receive')).toEqual(['ore 3']);
    expect(screen.getByRole('group').getAttribute('aria-label')).toBe(
      'Offre de Ada. Tu donnes 3 cartes minerai. Tu reçois 2 cartes bois.',
    );
  });

  it('draws one picture of each kind with its count once the pictures take too much room', () => {
    const props = barProps({});
    const give = { wood: 2, brick: 2, wheat: 2, wool: 2 };
    const { rerender } = render(<RushOfferBar {...props} offer={{ ...props.offer, give }} />);
    expect(countPictures()).toBe(1);
    expect(readSide('give')).toEqual(['wood 2', 'brick 2', 'wheat 2', 'wool 2']);
    rerender(<RushOfferBar {...props} />);
    expect(countPictures()).toBe(2);
    const readSize = () => document.querySelector('[data-offer-side=give]')?.className;
    expect(readSize()).not.toContain('text-base');
    const singles = { wood: 1, brick: 1, wheat: 1 };
    rerender(<RushOfferBar {...props} offer={{ ...props.offer, give: singles }} />);
    expect(readSize()).toContain('narrow:text-base');
    const threes = { wood: 3, brick: 3, wheat: 3 };
    rerender(<RushOfferBar {...props} offer={{ ...props.offer, give: threes }} />);
    expect(document.querySelector('[data-offer-side=give]')?.className).toContain('text-base');
  });

  it('answers with its two buttons, the yes one off without the cards', () => {
    const props = barProps({ offerCount: 2 });
    const { rerender } = render(<RushOfferBar {...props} />);
    screen.getByRole('button', { name: /^Refuser/ }).click();
    screen.getByRole('button', { name: /^Accepter/ }).click();
    expect(vi.mocked(props.onAnswer).mock.calls).toEqual([['refuse'], ['accept']]);
    expect(screen.getByRole('group').textContent).toContain('2');
    rerender(<RushOfferBar {...barProps({ canAccept: false })} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /^Accepter/ }).disabled).toBe(
      true,
    );
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /^Refuser/ }).disabled).toBe(
      false,
    );
  });
});
