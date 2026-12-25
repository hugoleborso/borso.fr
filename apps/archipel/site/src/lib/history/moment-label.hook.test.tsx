// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import { useMomentLabel, useOpenGameName, useReplayGameName } from './moment-label.hook';

function MomentProbe({ iso }: { readonly iso: string }) {
  const labelMoment = useMomentLabel();
  return <p data-testid="moment">{labelMoment(iso)}</p>;
}

function NameProbe({ iso }: { readonly iso: string }) {
  const nameOpening = useOpenGameName();
  const nameReplay = useReplayGameName();
  return (
    <>
      <p data-testid="open">{nameOpening(iso)}</p>
      <p data-testid="replay">{nameReplay(iso)}</p>
    </>
  );
}

const SPOKEN_CASES = [
  [
    'fr',
    new Date(2026, 11, 21, 19, 55),
    'Ouvrir la partie d’aujourd’hui, 19 h 55',
    'Revoir la partie d’aujourd’hui, 19 h 55',
  ],
  [
    'fr',
    new Date(2026, 11, 20, 8, 5),
    'Ouvrir la partie d’hier, 8 h 05',
    'Revoir la partie d’hier, 8 h 05',
  ],
  [
    'fr',
    new Date(2026, 11, 16, 21, 0),
    'Ouvrir la partie du mercredi 16 déc.',
    'Revoir la partie du mercredi 16 déc.',
  ],
  ['en', new Date(2026, 11, 21, 19, 55), 'Open today’s game, 19:55', 'Replay today’s game, 19:55'],
  [
    'en',
    new Date(2026, 11, 20, 8, 5),
    'Open yesterday’s game, 8:05',
    'Replay yesterday’s game, 8:05',
  ],
  [
    'en',
    new Date(2026, 11, 16, 21, 0),
    'Open the game of Wednesday, Dec 16',
    'Replay the game of Wednesday, Dec 16',
  ],
] as const;

describe('the spoken name of a game a row opens or replays', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 21, 21, 0));
  });
  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    await i18next.changeLanguage('fr');
  });

  it.each(SPOKEN_CASES)('reads naturally in %s for %s', async (language, moment, open, replay) => {
    await i18next.changeLanguage(language);
    render(<NameProbe iso={moment.toISOString()} />);
    expect(screen.getByTestId('open').textContent).toBe(open);
    expect(screen.getByTestId('replay').textContent).toBe(replay);
  });
});

// @FollowsBlueprint test-hook-probe
describe('useMomentLabel', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 21, 9, 0));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('names today and yesterday with the time of day, breaking a wrapped row only after the dot', () => {
    render(<MomentProbe iso={new Date(2026, 11, 21, 8, 5).toISOString()} />);
    expect(screen.getByTestId('moment').textContent).toBe('Aujourd’hui\u00A0· 8\u00A0h\u00A005');
    cleanup();
    render(<MomentProbe iso={new Date(2026, 11, 20, 21, 32).toISOString()} />);
    expect(screen.getByTestId('moment').textContent).toBe('Hier\u00A0· 21\u00A0h\u00A032');
  });

  it('keeps the English day and its time in one piece the same way', async () => {
    await i18next.changeLanguage('en');
    render(<MomentProbe iso={new Date(2026, 11, 21, 8, 5).toISOString()} />);
    expect(screen.getByTestId('moment').textContent).toBe('Today\u00A0· 8:05');
    cleanup();
    render(<MomentProbe iso={new Date(2026, 11, 20, 21, 32).toISOString()} />);
    expect(screen.getByTestId('moment').textContent).toBe('Yesterday\u00A0· 21:32');
    await i18next.changeLanguage('fr');
  });

  it('names an older day by its date', () => {
    render(<MomentProbe iso={new Date(2026, 11, 16, 21, 0).toISOString()} />);
    expect(screen.getByTestId('moment').textContent).toBe('Mercredi 16 déc.');
  });
});
