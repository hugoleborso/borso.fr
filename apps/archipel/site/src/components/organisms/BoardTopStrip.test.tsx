// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import type { ComponentProps } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BoardTopStrip } from './BoardTopStrip';

const translate = i18next.getFixedT('fr', 'game');

function stripProps(
  change: Partial<ComponentProps<typeof BoardTopStrip>> = {},
): ComponentProps<typeof BoardTopStrip> {
  return {
    deadline: null,
    dice: null,
    eventDie: null,
    rollRevision: null,
    isTumbling: false,
    isWide: false,
    pause: null,
    onOpenMenu: vi.fn(),
    onOpenReactions: vi.fn(),
    ...change,
  };
}

function listControls(): Element[] {
  return [...document.querySelectorAll('button, [role="timer"], [data-pause]')];
}

// @FollowsBlueprint test-component-render
describe('BoardTopStrip', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  afterEach(cleanup);

  it('opens the menu and the reactions', () => {
    const props = stripProps();
    render(<BoardTopStrip {...props} />);
    fireEvent.click(screen.getByRole('button', { name: translate('menu.open') }));
    expect(props.onOpenMenu).toHaveBeenCalledOnce();
    expect(props.onOpenReactions).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: translate('reaction.open') }));
    expect(props.onOpenReactions).toHaveBeenCalledOnce();
  });

  it('sets the clock between the menu and the reactions, and only while time is counted', () => {
    const { rerender } = render(<BoardTopStrip {...stripProps()} />);
    expect(screen.queryByRole('timer')).toBeNull();
    rerender(<BoardTopStrip {...stripProps({ deadline: '2099-01-01T00:00:00.000Z' })} />);
    expect(listControls()).toEqual([
      screen.getByRole('button', { name: translate('menu.open') }),
      screen.getByRole('timer'),
      screen.getByRole('button', { name: translate('reaction.open') }),
    ]);
  });

  it('ends its controls with the pause, so the pause never covers the board', () => {
    render(<BoardTopStrip {...stripProps({ pause: <span data-pause /> })} />);
    expect(listControls().at(-1)?.hasAttribute('data-pause')).toBe(true);
  });

  it('shows the last roll on white dice and says its total, with the event die of a cities game', () => {
    const { rerender } = render(<BoardTopStrip {...stripProps()} />);
    expect(document.querySelector('[data-dice]')).toBeNull();
    rerender(<BoardTopStrip {...stripProps({ dice: [2, 5] })} />);
    const dice = screen.getByRole('img', { name: translate('dice.last', { total: 7 }) });
    const faces = [...dice.querySelectorAll<SVGElement>('[data-die]')];
    expect(faces.map((face) => face.dataset.die)).toEqual(['2', '5']);
    expect(document.querySelector('[data-event-die]')).toBeNull();
    rerender(<BoardTopStrip {...stripProps({ dice: [2, 5], eventDie: 'trade' })} />);
    const event = screen.getByRole('img', { name: translate('dice.event.trade') });
    expect(event.dataset.eventDie).toBe('trade');
  });

  it('hands a new roll to new dice, and leaves the menu where it is', () => {
    const roll = { dice: [3, 3], rollRevision: 4 } as const;
    const { rerender } = render(<BoardTopStrip {...stripProps(roll)} />);
    const dice = document.querySelector('[data-dice]');
    const menu = screen.getByRole('button', { name: translate('menu.open') });
    rerender(<BoardTopStrip {...stripProps({ ...roll, rollRevision: 9, isTumbling: true })} />);
    expect(document.querySelector('[data-dice]')).not.toBe(dice);
    expect(document.querySelector('.animate-dice-arrive [data-dice]')).not.toBeNull();
    expect(screen.getByRole('button', { name: translate('menu.open') })).toBe(menu);
  });
});
