// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import {
  buildChoiceStep,
  buildTrainingCard,
  buildTrainingDriver,
  say,
} from '@/training/training-machine.test-utils';
import type { MissedAnswer, TrainingSnapshot } from '@/training/training-machine.types';
import { createTrainingMachine } from '@/training/training-machine.utils';
import { TrainingSummary } from './TrainingSummary';

function buildMissed(word: string): MissedAnswer {
  const step = buildChoiceStep({ prompt: say(`Question ${word}`) });
  return {
    card: buildTrainingCard('word', { cardId: `word:${word}`, board: null, steps: [step] }),
    step,
  };
}

function showSummary(missedAnswers: readonly MissedAnswer[]): void {
  const snapshot: TrainingSnapshot = {
    ...createTrainingMachine(buildTrainingDriver().options).getSnapshot(),
    phase: 'completed',
    cardCount: 2,
    missedAnswers,
  };
  render(
    <TrainingSummary
      coach={<p>The coach</p>}
      snapshot={snapshot}
      boardStyle="veillee"
      readText={(ref) => (typeof ref === 'string' ? ref : JSON.stringify(ref))}
      onAgain={vi.fn()}
      onDone={vi.fn()}
    />,
  );
}

function readActionBarClass(): string {
  const bar = screen.getByRole('button', { name: 'Done' }).parentElement;
  return `${bar?.parentElement?.className ?? ''} ${bar?.className ?? ''}`;
}

// @FollowsBlueprint test-component-render
describe('the summary of a training session', () => {
  it('has no tab when nothing was missed', () => {
    showSummary([]);
    expect(screen.queryByRole('tablist')).toBeNull();
    screen.getByText('The coach');
    screen.getByRole('button', { name: 'Again' });
    expect(readActionBarClass()).toContain('roomy:static');
  });

  it('holds its actions in one place at every width, whichever tab is shown', async () => {
    showSummary([buildMissed('fork')]);
    const barOfTheResult = readActionBarClass();
    expect(barOfTheResult).toMatch(/^absolute /);
    expect(barOfTheResult).not.toContain('roomy:static');
    expect(barOfTheResult).toContain('roomy:max-lg:pl-[max(1.5rem,calc(50vw-18rem))]');
    expect(barOfTheResult).toContain('lg:pl-[max(1.5rem,calc(50vw-30.5rem))]');
    await userEvent.click(screen.getByRole('tab', { name: 'To see again' }));
    expect(readActionBarClass()).toBe(barOfTheResult);
  });

  it('opens on the result, and keeps the missed cards alone under a second tab', async () => {
    showSummary([buildMissed('fork'), buildMissed('pin')]);
    screen.getByText('The coach');
    screen.getByRole('progressbar');
    expect(screen.queryByRole('list', { name: 'To see again' })).toBeNull();
    expect(document.querySelector('[data-one-screen]')).not.toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'To see again' }));
    const missed = within(screen.getByRole('list', { name: 'To see again' }));
    expect(missed.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(document.querySelector('[data-one-screen]')).toBeNull();
    screen.getByRole('button', { name: 'Done' });
    screen.getByRole('button', { name: 'Again' });
  });
});
