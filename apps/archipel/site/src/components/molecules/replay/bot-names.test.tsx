// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { GroupGameItem } from '@site/components/molecules/groups/GroupGameItem';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordLogLine } from './RecordLogLine';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mount(node: ReactNode): void {
  act(() => {
    stage.root?.render(node);
  });
}

beforeEach(() => {
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(() => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
});

const translateGame = i18next.getFixedT(null, 'game');
const translateGroups = i18next.getFixedT(null, 'groups');

function nameBot(level: 'casual' | 'expert'): string {
  return translateGame('bot.name', { level: translateGame(`bot.level.${level}`) });
}

// @FollowsBlueprint test-component-render
describe('bot names outside the game screen', () => {
  it('names the bot of a replay line with its level, as the summary of the same game does', () => {
    mount(
      <RecordLogLine
        line={{ revision: 4, seat: 1, actionType: 'roll', label: 'roll', dice: [3, 4] }}
        seat={{ nickname: '', botLevel: 'casual', colour: 'blue' }}
      />,
    );
    expect(document.body.textContent).toContain(nameBot('casual'));
    mount(
      <RecordLogLine
        line={{ revision: 5, seat: 0, actionType: 'roll', label: 'roll', dice: [3, 4] }}
        seat={{ nickname: 'Léa', botLevel: null, colour: 'red' }}
      />,
    );
    expect(document.body.textContent).toContain('Léa');
    const wordsOf = (text: string) =>
      [...document.querySelectorAll('p span')].findLast((part) => part.textContent === text)
        ?.classList;
    const label = wordsOf(i18next.t('replay:log.roll'));
    expect(label).toBeDefined();
    expect(label).not.toContain('truncate');
  });

  it('leaves a long name of a replay line whole unless its line is full, and still says it whole', () => {
    mount(
      <RecordLogLine
        line={{ revision: 5, seat: 0, actionType: 'roll', label: 'roll', dice: [3, 4] }}
        seat={{ nickname: 'Maximilienne-Alexandrine', botLevel: null, colour: 'red' }}
      />,
    );
    const shown = document.querySelector('p [title]');
    expect(shown?.textContent).toBe('Maximilienne-Alexandrine');
    expect(shown?.getAttribute('title')).toBe('Maximilienne-Alexandrine');
    expect(shown?.classList).toContain('truncate');
    expect(document.querySelector('p .sr-only')?.textContent).toBe('Maximilienne-Alexandrine');
  });

  it('names the bot that won a group game with its level', () => {
    mount(
      <ul>
        <GroupGameItem
          game={{
            code: 'BOTWN',
            mode: 'classic',
            finishedAt: '2026-12-20T21:52:00.000Z',
            winner: { nickname: '', botLevel: 'expert', colour: 'blue', points: 10 },
          }}
          moment="hier"
          replayName="Revoir la partie d’hier, 21 h 52"
          onOpen={vi.fn()}
          onReplay={vi.fn()}
        />
      </ul>,
    );
    const labels = [...document.querySelectorAll('[aria-label]')].map((node) =>
      node.getAttribute('aria-label'),
    );
    expect(labels).toContain(translateGroups('games.winner', { name: nameBot('expert') }));
  });
});
