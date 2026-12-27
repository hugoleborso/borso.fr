// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import type { AbsenceSummary } from '@domain/views/live-message.types';
import type { MutationStatus } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AbsenceSheet } from './AbsenceSheet';

const translate = i18next.getFixedT(null, 'game');

const FIVE_TURNS: AbsenceSummary = {
  reason: 'absent',
  turns: 5,
  dice: null,
  received: { wood: 3, ore: 1 },
  stolen: { wool: 1 },
  built: [
    { piece: 'road', count: 2 },
    { piece: 'improvement', count: 1 },
  ],
  points: { before: 3, after: 4 },
};
const ONE_TURN: AbsenceSummary = {
  ...FIVE_TURNS,
  reason: 'turn-timer',
  turns: 1,
  dice: [4, 5],
  received: { wood: 1, brick: 1 },
};

function show(summary: AbsenceSummary | null, resumeStatus: MutationStatus = 'idle') {
  const onResume = vi.fn();
  render(
    <AbsenceSheet summary={summary} colour="red" resumeStatus={resumeStatus} onResume={onResume} />,
  );
  return onResume;
}

function readRows(): string[] {
  return screen.queryAllByRole('listitem').map((row) => row.textContent);
}

function nameCard(name: string, count: number): HTMLElement {
  return screen.getByRole('img', { name: translate('hand.card', { card: name, count }) });
}

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('AbsenceSheet', () => {
  it('sums up several turns with the cards, the pieces and the points', () => {
    show(FIVE_TURNS);
    const title = translate('resume.titleOfTurns', { turns: 5 });
    expect(screen.getByRole('dialog', { name: title })).toBeTruthy();
    expect(screen.getByRole('heading').textContent).toBe(title);
    expect(readRows()).toEqual([
      `${translate('resume.received')}31`,
      `${translate('resume.stolen')}1`,
      `${translate('resume.built')}21`,
      `${translate('resume.points')}34`,
    ]);
    expect(nameCard(translate('resource.wood'), 3).textContent).toBe('3');
    expect(nameCard(translate('build.road'), 2).dataset.built).toBe('road');
    expect(nameCard(translate('build.improvement'), 1).dataset.built).toBe('improvement');
    expect(document.querySelector('[data-robot-face=red]')).not.toBeNull();
  });

  it('says why a bot played one turn, its dice and its cards without a count', () => {
    show(ONE_TURN);
    expect(screen.getByRole('heading').textContent).toBe(translate('resume.title'));
    expect(screen.getByText(translate('resume.reason.turn-timer'))).toBeTruthy();
    expect(readRows()).toEqual([`${translate('resume.dice')}4 + 5`, translate('resume.received')]);
    expect(nameCard(translate('resource.brick'), 1)).toBeTruthy();
  });

  it('still gives the seat back when nothing is known of the absence', () => {
    const onResume = show(null);
    expect(readRows()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: translate('resume.button') }));
    expect(onResume).toHaveBeenCalledOnce();
  });

  it('stays open until the seat is taken back, and waits for the answer once pressed', () => {
    show(FIVE_TURNS, 'pending');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole<HTMLButtonElement>('button').disabled).toBe(true);
  });

  it('says that taking the seat back failed where the title stood, and offers it again', () => {
    show(FIVE_TURNS);
    expect(screen.queryByRole('alert')).toBeNull();
    cleanup();
    show(FIVE_TURNS, 'error');
    const sheet = within(screen.getByRole('dialog'));
    expect(sheet.getByRole('alert').textContent).toBe(i18next.t('failed', { ns: 'lobby' }));
    expect(sheet.queryByRole('heading')).toBeNull();
    expect(sheet.getByRole<HTMLButtonElement>('button').disabled).toBe(false);
  });
});
