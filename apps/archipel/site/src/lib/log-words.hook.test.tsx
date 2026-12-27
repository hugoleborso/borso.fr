// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { cleanup, render } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { makeFixtureCache } from './game-cache.test-utils';
import { projectPanels } from './game-screen.core';
import type { LogEntry } from './log-entries.core';
import { useLogWords } from './log-words.hook';

const LINE: LogEntry = {
  key: 'line',
  seat: 0,
  parts: [],
  sentence: 'roll',
  refusal: null,
  filter: null,
};
const PANELS = projectPanels(makeFixtureCache()).map((panel) =>
  panel.seat === 1 ? { ...panel, botLevel: 'expert' as const } : { ...panel, botLevel: null },
);

function Probe() {
  const { seatOf, sentenceOf } = useLogWords(PANELS, 0, (seat) => `player ${seat}`);
  const lines = [
    ...([0, 1, 5] as const).map((seat) => JSON.stringify(seatOf(seat))),
    sentenceOf(LINE),
    sentenceOf({ ...LINE, refusal: 'not-your-turn' }),
  ];
  return (
    <ul>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

// @FollowsBlueprint test-hook-probe
describe('the words of a line of the log', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });
  afterEach(cleanup);

  it('calls the own seat « Moi », the others by their name, and tells which one is a robot', () => {
    render(<Probe />);
    const [own, robot, nobody, sentence, refusal] = [...document.querySelectorAll('li')].map(
      ({ textContent }) => textContent,
    );
    expect(JSON.parse(own ?? '')).toStrictEqual({
      name: 'Moi',
      colour: PANELS[0]?.colour,
      isBot: false,
    });
    expect(JSON.parse(robot ?? '')).toStrictEqual({
      name: 'player 1',
      colour: PANELS[1]?.colour,
      isBot: true,
    });
    expect(nobody).toBe('null');
    const translate = i18next.getFixedT('fr', 'log');
    expect(sentence).toBe(translate('sentence.roll'));
    expect(refusal).toBe(translate('refusal.not-your-turn'));
  });
});
