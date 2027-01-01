// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n';
import { ApiError } from '../../lib/api-error';
import type { RaceEditionDto, RankedRunnerDto } from '../../lib/race.types';
import { RefusalText } from './RefusalText';
import type { AdminErrorMessage } from './admin-errors.core';

const registerPunch = vi.fn();
const voidPunch = vi.fn();
const recordPassage = vi.fn();
const deletePassage = vi.fn();
const COL_STATION = { id: 'col', name: 'Col de la Crusille', distanceMeters: 2_400 };

vi.mock('../../lib/queries/punches', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRegisterPunch: () => ({ mutateAsync: registerPunch, isPending: false }),
  useVoidPunch: () => ({ mutateAsync: voidPunch, isPending: false }),
}));

vi.mock('../../lib/queries/passages.queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useEditionPassages: () => ({ data: { passages: [] } }),
  useRecordPassage: () => ({ mutateAsync: recordPassage, isPending: false }),
  useDeletePassage: () => ({ mutateAsync: deletePassage, isPending: false }),
}));

vi.mock('../../lib/queries/edition-settings.queries', () => ({
  usePublicRegistrationSettings: () => ({ data: { registration: { stations: [COL_STATION] } } }),
}));

vi.mock('../../observability/sentry', () => ({
  recordAnalyticsEvent: () => undefined,
}));

const { PunchPanel: ControlledPunchPanel } = await import('./PunchPanel');

type PunchPanelProps = ComponentProps<typeof ControlledPunchPanel>;

function PunchPanel(props: Omit<PunchPanelProps, 'isFailureShown' | 'onFailureChange'>) {
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
  return (
    <>
      <RefusalText failure={failure} />
      <ControlledPunchPanel
        {...props}
        isFailureShown={failure !== null}
        onFailureChange={setFailure}
      />
    </>
  );
}

const RACE_START = '2026-06-13T04:00:00.000Z';
const RACE_START_MS = new Date(RACE_START).getTime();
const HOUR_MS = 60 * 60 * 1000;

const EDITION: RaceEditionDto = {
  slug: 'lepin-2026',
  displayName: 'Last Loop Lépin 2026',
  startsAt: RACE_START,
  endsAt: '2026-06-13T20:00:00.000Z',
  sunriseAt: '2026-06-13T03:45:00.000Z',
  sunsetAt: '2026-06-13T19:45:00.000Z',
  intervalMinutes: 60,
  status: 'live',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

const ALICE: RankedRunnerDto = {
  runner: {
    editionSlug: 'lepin-2026',
    slug: 'alice',
    displayName: 'Alice',
    photoKey: null,
    photoUrl: null,
    bib: 1,
  },
  rank: 1,
  status: { kind: 'in-race', lastLoop: 0 },
  lastLoopDurationMs: null,
  lastFinishedAt: null,
};

function Wrapper({ children }: { readonly children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

async function punchAliceThenUndo(refusal: Error) {
  registerPunch.mockResolvedValue({ punch: { id: 'punch-1' } });
  voidPunch.mockRejectedValueOnce(refusal);
  const user = userEvent.setup();
  render(
    <PunchPanel
      isFinishPrompted={false}
      edition={EDITION}
      ranked={[ALICE]}
      now={new Date(RACE_START_MS)}
    />,
    { wrapper: Wrapper },
  );
  await user.click(screen.getByRole('button', { name: /Alice/ }));
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  return user;
}

// @FollowsBlueprint test-component-render
describe('PunchPanel', () => {
  beforeEach(() => {
    registerPunch.mockReset().mockResolvedValue(null);
    voidPunch.mockReset().mockResolvedValue(null);
    recordPassage.mockReset().mockResolvedValue(null);
    deletePassage.mockReset().mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
  });

  it('shows one tile per runner still in the race', () => {
    render(
      <PunchPanel
        isFinishPrompted={false}
        edition={EDITION}
        ranked={[ALICE]}
        now={new Date(RACE_START_MS)}
      />,
      {
        wrapper: Wrapper,
      },
    );
    expect(screen.getByRole('button', { name: /Alice/ })).toBeDefined();
  });

  it('shows the race as over, with no loop and no countdown, once the edition is finished', () => {
    render(
      <PunchPanel
        edition={{ ...EDITION, status: 'finished' }}
        ranked={[ALICE]}
        now={new Date(RACE_START_MS)}
        isFinishPrompted={false}
      />,
      { wrapper: Wrapper },
    );
    expect(screen.getByText('Race over')).toBeDefined();
    expect(screen.queryByText(/Loop \d/)).toBeNull();
    expect(screen.queryByText('Top in')).toBeNull();
    expect(screen.queryByRole('button', { name: /Alice/ })).toBeNull();
  });

  it('shows the race as over once its end has passed, even while the edition is still live', () => {
    render(
      <PunchPanel
        edition={EDITION}
        ranked={[ALICE]}
        now={new Date(new Date(EDITION.endsAt).getTime())}
        isFinishPrompted={false}
      />,
      { wrapper: Wrapper },
    );
    expect(screen.getByText('Race over')).toBeDefined();
    expect(screen.queryByText('Top in')).toBeNull();
  });

  it('marks the tile as punched as soon as the organiser taps it', async () => {
    const user = userEvent.setup();
    render(
      <PunchPanel
        isFinishPrompted={false}
        edition={EDITION}
        ranked={[ALICE]}
        now={new Date(RACE_START_MS)}
      />,
      {
        wrapper: Wrapper,
      },
    );
    await user.click(screen.getByRole('button', { name: /Alice/ }));
    expect(registerPunch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Alice/ }).dataset.tone).toBe('punched');
    await user.click(screen.getByRole('button', { name: 'To punch · 0' }));
    expect(screen.queryByRole('button', { name: /Alice/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Punched · 1' }));
    expect(screen.getByRole('button', { name: /Alice/ }).dataset.tone).toBe('punched');
  });

  it('stops showing a pending punch once the race ticks into the next loop, the overlay carrying the loop it belongs to and so no longer matching', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <PunchPanel
        isFinishPrompted={false}
        edition={EDITION}
        ranked={[ALICE]}
        now={new Date(RACE_START_MS)}
      />,
      { wrapper: Wrapper },
    );
    await user.click(screen.getByRole('button', { name: /Alice/ }));
    expect(screen.getByRole('button', { name: 'Punched · 1' })).toBeDefined();

    rerender(
      <PunchPanel
        isFinishPrompted={false}
        edition={EDITION}
        ranked={[ALICE]}
        now={new Date(RACE_START_MS + HOUR_MS)}
      />,
    );
    expect(screen.getByRole('button', { name: /Alice/ }).dataset.tone).not.toBe('punched');
    expect(screen.getByRole('button', { name: 'Punched · 0' })).toBeDefined();
  });

  it('keeps showing a runner the server already credited as punched', async () => {
    const user = userEvent.setup();
    const credited: RankedRunnerDto = { ...ALICE, status: { kind: 'in-race', lastLoop: 1 } };
    render(
      <PunchPanel
        isFinishPrompted={false}
        edition={EDITION}
        ranked={[credited]}
        now={new Date(RACE_START_MS)}
      />,
      {
        wrapper: Wrapper,
      },
    );
    await user.click(screen.getByRole('button', { name: 'Punched · 1' }));
    expect(screen.getByRole('button', { name: /Alice/ }).dataset.tone).toBe('punched');
  });

  it('offers to undo the last punch, and voids it when the organiser asks', async () => {
    registerPunch.mockResolvedValue({ punch: { id: 'punch-1' } });
    const user = userEvent.setup();
    render(
      <PunchPanel
        isFinishPrompted={false}
        edition={EDITION}
        ranked={[ALICE]}
        now={new Date(RACE_START_MS)}
      />,
      {
        wrapper: Wrapper,
      },
    );
    await user.click(screen.getByRole('button', { name: /Alice/ }));
    await user.click(screen.getByRole('button', { name: /undo|annuler/i }));
    expect(voidPunch).toHaveBeenCalledWith({
      punchId: 'punch-1',
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
    });
  });

  it('gives the undo back when it is refused, with the punch still shown, and forgets the message on the next try', async () => {
    const user = await punchAliceThenUndo(new TypeError('Failed to fetch'));
    expect(screen.getByRole('alert').textContent).toBe('Alice · No connection. Try again.');
    expect(screen.getByRole('button', { name: 'Punched · 1' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(voidPunch).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Punched · 0' })).toBeDefined();
  });

  it('does not offer to undo again a punch that no longer exists', async () => {
    await punchAliceThenUndo(new ApiError(404, { error: 'punch-not-found' }));
    expect(screen.getByRole('alert').textContent).toBe('Alice · This punch no longer exists.');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Punched · 0' })).toBeDefined();
  });

  it('records a station passage instead of a punch once a station is chosen', async () => {
    const user = userEvent.setup();
    render(
      <PunchPanel
        isFinishPrompted={false}
        edition={EDITION}
        ranked={[ALICE]}
        now={new Date(RACE_START_MS)}
      />,
      {
        wrapper: Wrapper,
      },
    );
    await user.selectOptions(screen.getByRole('combobox'), 'col');
    await user.click(screen.getByRole('button', { name: /Alice/ }));
    expect(registerPunch).not.toHaveBeenCalled();
    expect(recordPassage).toHaveBeenCalledWith({
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      loopIndex: 1,
      stationId: 'col',
    });
  });

  it('punches the runner whose bib the organiser types on the keypad', async () => {
    const user = userEvent.setup();
    render(
      <PunchPanel
        isFinishPrompted={false}
        edition={EDITION}
        ranked={[ALICE]}
        now={new Date(RACE_START_MS)}
      />,
      {
        wrapper: Wrapper,
      },
    );
    await user.click(screen.getByRole('button', { name: /keypad|clavier/i }));
    await user.click(screen.getByRole('button', { name: /(Digit|Chiffre) 1$/ }));
    await user.click(screen.getByRole('button', { name: /^(punch|pointer)$/i }));
    expect(registerPunch).toHaveBeenCalledWith({ editionSlug: 'lepin-2026', runnerSlug: 'alice' });
  });
});
