// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { prepareExampleLine } from '@/review/line-pass.test-utils';
import type { TurnPrompt } from '@/review/line-pass-view.core';
import { LinePassQuestion } from './LinePassQuestion';

const [OPPONENT_MOVE = null] = prepareExampleLine('Main line').moves;

// @FollowsBlueprint test-component-render
it.each<[TurnPrompt, string, boolean]>([
  ['your-move', 'Your moveWhite played 1.\u00a0d4', false],
  ['opponent-moving', "Opponent's move", true],
  ['none', '', true],
])(
  'names the move of the opponent only when the reader has the move: %s',
  (turnPrompt, text, isShowDisabled) => {
    render(
      <LinePassQuestion
        mode="memory"
        shownMove={null}
        opponentMove={OPPONENT_MOVE}
        turnPrompt={turnPrompt}
        onShow={vi.fn()}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe(text);
    expect(screen.getByRole('button', { name: 'Show' })).toHaveProperty('disabled', isShowDisabled);
  },
);
