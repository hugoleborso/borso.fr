// @vitest-environment jsdom
import { type GearPlacement, UNPLACED_GEAR } from '@domain/stage-plot.core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BREAKPOINT_BELOW_LG,
  BREAKPOINT_STAGE_ALONE,
} from '../../components/molecules/media-query-matching.hook';
import '../../i18n/i18n.setup';
import type { openStageScene } from '../../lib/stage-scene.adapter';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { SessionGearPage } from './SessionGearPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

const scene = vi.hoisted(() => ({
  open: vi.fn<typeof openStageScene>(),
  show: vi.fn(),
  fly: vi.fn(),
  close: vi.fn(),
}));

vi.mock('../../lib/second-touch.adapter', () => ({ absorbSecondTouch: vi.fn() }));
vi.mock('../../lib/stage-scene.adapter', () => ({ openStageScene: scene.open }));

const CONCERT_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const GEAR_PATH = `/sessions/${CONCERT_ID}/gear`;
const BORSO = { id: 'cccccccc-3333-4333-8333-333333333333', firstName: 'Borso', color: '#2d5fa0' };
const CONCERT = {
  id: CONCERT_ID,
  kind: 'concert',
  date: '2026-12-17T19:00:00.000Z',
  venue: 'Punk Paradise',
  capacity: null,
  friendsCountPerMember: {},
  preparedConcertId: null,
};

function stagedItem(position: number, label: string, placement: Partial<GearPlacement>): object {
  return {
    id: `0000000${String(position)}-7777-4777-8777-777777777777`,
    sessionId: CONCERT_ID,
    label,
    status: 'to_find',
    memberId: null,
    position,
    ...UNPLACED_GEAR,
    ...placement,
  };
}

const STAGED = [
  stagedItem(0, 'Micro voix', { stageObject: 'lead-voice-mic', note: 'Tester le larsen' }),
  stagedItem(1, 'XLR 3', { stageObject: 'cable-3' }),
];

const activeStubs: FetchStub[] = [];

function stubGearApi(
  items: readonly object[] = STAGED,
  answerWrite = (): Promise<Response> => Promise.resolve(jsonResponse({ error: 'boom' }, 409)),
): void {
  activeStubs.push(
    stubFetch(async (request) => {
      const path = new URL(request.url).pathname;
      if (request.method !== 'GET') return await answerWrite();
      if (path === '/api/gear-items') return jsonResponse({ items });
      if (path === '/api/members') return jsonResponse({ members: [BORSO] });
      if (path === '/api/me') return jsonResponse({ memberId: BORSO.id });
      if (path === '/api/sessions') return jsonResponse({ sessions: [CONCERT] });
      return jsonResponse(EMPTY_BAND_ANSWERS[path] ?? {});
    }),
  );
}

function BackGesture(): JSX.Element {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(-1)}>
      back gesture
    </button>
  );
}

function renderAt(entry: string): void {
  render(
    <BandProvider isSendingChanges memberId={BORSO.id} client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={['/sessions', entry]} initialIndex={1}>
        <Routes>
          <Route path="/sessions/:sessionId/gear" element={<SessionGearPage />} />
          <Route path="/sessions" element={<p>the schedule</p>} />
        </Routes>
        <BackGesture />
      </MemoryRouter>
    </BandProvider>,
  );
}

async function enterFullScreen(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: 'Full screen' }));
  return await screen.findByRole('dialog', { name: 'Stage in 3D' });
}

async function expectThePageAgain(): Promise<void> {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('button', { name: 'Full screen' })).toBeTruthy();
  expect(screen.queryByText('the schedule')).toBeNull();
}

async function pickInTheList(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('tab', { name: 'Gear' }));
  fireEvent.click(screen.getByRole('button', { name: 'Show Micro voix' }));
  const dialog = await screen.findByRole('dialog', { name: 'Stage in 3D' });
  await within(dialog).findByRole('article', { name: 'Micro voix' });
  return dialog;
}

function pickMicOnStage(): void {
  scene.open.mock.lastCall?.[1]('lead-voice-mic');
}

const CLOSINGS: readonly (readonly [string, (dialog: HTMLElement) => void])[] = [
  ['its button', () => fireEvent.click(screen.getByRole('button', { name: 'Leave' }))],
  ['Escape', (dialog) => fireEvent(dialog, new Event('close'))],
  ['the back gesture', () => fireEvent.click(screen.getByText('back gesture'))],
];

// @FollowsBlueprint test-component-render
describe('the stage of the gear page in full screen', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    scene.open.mockImplementation((host) => {
      host.prepend(document.createElement('canvas'));
      return { show: scene.show, fly: scene.fly, close: scene.close };
    });
    stubGearApi();
  });
  afterEach(() => {
    cleanup();
    for (const stub of activeStubs.splice(0)) stub.restore();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('shows the stage, its layers and its views, and nothing of the page', async () => {
    renderAt(GEAR_PATH);
    const dialog = await enterFullScreen();
    expect(dialog.querySelector('canvas')).not.toBeNull();
    expect(
      within(dialog)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label') ?? button.textContent),
    ).toEqual([
      'Leave',
      'Cables',
      'Names',
      'Musicians',
      'Audience',
      'Top',
      'Guitar',
      'Drums',
      'Piano',
      'Bass',
      'Console',
    ]);
    expect(within(dialog).queryByRole('tab')).toBeNull();
    expect(within(dialog).queryByRole('link')).toBeNull();
    expect(within(dialog).queryByRole('heading')).toBeNull();
  });

  it.each(CLOSINGS)('closes with %s, and keeps the layers and the view', async (_name, close) => {
    renderAt(GEAR_PATH);
    const dialog = await enterFullScreen();
    const canvas = dialog.querySelector('canvas');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Names' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Drums' }));
    close(dialog);
    await expectThePageAgain();
    expect(screen.getByRole('button', { name: 'Names' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(screen.getByRole('region', { name: 'Stage in 3D' }).querySelector('canvas')).toBe(
      canvas,
    );
    expect(scene.fly).toHaveBeenCalledExactlyOnceWith('drums');
    expect(scene.open).toHaveBeenCalledOnce();
    expect(scene.close).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Full screen' }));
  });

  it.each(CLOSINGS)('closes with %s, and keeps the object chosen', async (_name, close) => {
    renderAt(GEAR_PATH);
    const dialog = await enterFullScreen();
    await waitFor(() => expect(scene.open).toHaveBeenCalled());
    pickMicOnStage();
    await within(dialog).findByRole('article', { name: 'Micro voix' });
    close(dialog);
    await expectThePageAgain();
    expect(screen.getByRole('article', { name: 'Micro voix' })).toBeTruthy();
  });

  it('opens from its own address, and closes on the gear of the concert', async () => {
    renderAt(`${GEAR_PATH}?stage=full`);
    await screen.findByRole('dialog', { name: 'Stage in 3D' });
    expect(screen.queryByText('the schedule')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    await expectThePageAgain();
  });

  it('shows the card of a tapped object, walks to its cable, and closes on the stage', async () => {
    renderAt(GEAR_PATH);
    const dialog = await enterFullScreen();
    await waitFor(() => expect(scene.open).toHaveBeenCalled());
    pickMicOnStage();
    const card = await within(dialog).findByRole('article', { name: 'Micro voix' });
    expect(within(card).getByText('Tester le larsen')).toBeTruthy();
    expect(document.querySelectorAll('article')).toHaveLength(1);
    fireEvent.click(within(card).getByRole('button', { name: /XLR 3/ }));
    const cable = within(dialog).getByRole('article', { name: 'XLR 3' });
    fireEvent.click(within(cable).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('article')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Stage in 3D' })).toBeTruthy();
  });

  it('opens the edit sheet over the stage, and says there that a change failed', async () => {
    renderAt(GEAR_PATH);
    const dialog = await enterFullScreen();
    await waitFor(() => expect(scene.open).toHaveBeenCalled());
    pickMicOnStage();
    fireEvent.click(await within(dialog).findByRole('checkbox', { name: 'Micro voix: installed' }));
    expect(await within(dialog).findByRole('alert')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Edit' }));
    expect(await within(dialog).findByRole('dialog', { name: 'Edit the item' })).toBeTruthy();
  });

  it('gives Escape to the sheet while a save runs, never to the full screen under it', async () => {
    stubGearApi(STAGED, () => deferred<Response>().promise);
    renderAt(GEAR_PATH);
    const dialog = await enterFullScreen();
    await waitFor(() => expect(scene.open).toHaveBeenCalled());
    pickMicOnStage();
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Edit' }));
    const sheet = await within(dialog).findByRole('dialog', { name: 'Edit the item' });
    fireEvent.change(within(sheet).getByLabelText('Item'), { target: { value: 'SM58' } });
    const save = within(sheet).getByRole('button', { name: 'Save' });
    save.focus();
    fireEvent.click(save);
    await waitFor(() => expect(save).toHaveProperty('disabled', true));
    await waitFor(() => expect(document.activeElement).toBe(sheet));
    const isLeftToTheBrowser = fireEvent.keyDown(sheet, { key: 'Escape' });
    expect(isLeftToTheBrowser).toBe(false);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit the item' })).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Stage in 3D' })).toBeTruthy();
  });

  it('keeps what was typed in the sheet, and says there that the only item was not deleted', async () => {
    const answer = deferred<Response>();
    stubGearApi(STAGED.slice(0, 1), () => answer.promise);
    renderAt(GEAR_PATH);
    const dialog = await enterFullScreen();
    await waitFor(() => expect(scene.open).toHaveBeenCalled());
    pickMicOnStage();
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Edit' }));
    const sheet = await within(dialog).findByRole('dialog', { name: 'Edit the item' });
    fireEvent.change(within(sheet).getByLabelText('Item'), { target: { value: 'SM58' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Stage in 3D' })).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Edit the item' })).toBe(sheet);
    answer.resolve(jsonResponse({ error: 'boom' }, 409));
    const stageAgain = await screen.findByRole('dialog', { name: 'Stage in 3D' });
    expect(within(stageAgain).getByRole('dialog', { name: 'Edit the item' })).toBe(sheet);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(within(sheet).getByLabelText('Item')).toHaveProperty('value', 'SM58');
  });

  it('keeps the sheet in reach when the first item on a channel brings the full screen, then is refused', async () => {
    const answer = deferred<Response>();
    stubGearApi([], () => answer.promise);
    renderAt(`${GEAR_PATH}?stage=full`);
    fireEvent.click(await screen.findByRole('button', { name: 'Add an item' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add an item' });
    fireEvent.change(within(sheet).getByLabelText('Item'), { target: { value: 'SM58' } });
    fireEvent.change(within(sheet).getByRole('combobox', { name: 'Channel' }), {
      target: { value: 'lead-voice-mic' },
    });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add' }));
    const stage = await screen.findByRole('dialog', { name: 'Stage in 3D' });
    expect(within(stage).getByRole('dialog', { name: 'Add an item' })).toBe(sheet);
    answer.resolve(jsonResponse({ error: 'boom' }, 409));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Stage in 3D' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Add an item' })).toBe(sheet);
    expect(within(sheet).getByLabelText('Item')).toHaveProperty('value', 'SM58');
  });

  describe('opened by picking on a phone', () => {
    beforeEach(() => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === BREAKPOINT_BELOW_LG || query === BREAKPOINT_STAGE_ALONE,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each([
      ...CLOSINGS,
      [
        'the icon of the card',
        (dialog: HTMLElement) =>
          fireEvent.click(within(dialog).getByRole('button', { name: 'Close' })),
      ] as const,
    ])('goes back with %s to the page as it was', async (_name, close) => {
      renderAt(GEAR_PATH);
      const dialog = await pickInTheList();
      expect(document.querySelectorAll('article')).toHaveLength(1);
      fireEvent.click(within(dialog).getByRole('button', { name: /XLR 3/ }));
      await within(dialog).findByRole('article', { name: 'XLR 3' });
      close(dialog);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.queryByRole('article')).toBeNull();
      expect(screen.getByRole('tab', { name: 'Gear', selected: true })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Show Micro voix' })).toBeTruthy();
      expect(scene.show.mock.lastCall?.[0]).toMatchObject({ selected: null, isBriefVisit: false });
      fireEvent.click(screen.getByText('back gesture'));
      expect(await screen.findByText('the schedule')).toBeTruthy();
    });

    it('opens from the stage of the page, and from its channels, which stay open behind', async () => {
      renderAt(GEAR_PATH);
      await screen.findByRole('tab', { name: 'Stage' });
      await waitFor(() => expect(scene.open).toHaveBeenCalled());
      act(pickMicOnStage);
      const dialog = await screen.findByRole('dialog', { name: 'Stage in 3D' });
      expect(within(dialog).getByRole('article', { name: 'Micro voix' })).toBeTruthy();
      expect(scene.show.mock.lastCall?.[0]).toMatchObject({
        selected: 'lead-voice-mic',
        isBriefVisit: true,
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Names' }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
      await expectThePageAgain();
      expect(screen.getByRole('button', { name: 'Names' }).getAttribute('aria-pressed')).toBe(
        'false',
      );
      fireEvent.click(screen.getByRole('tab', { name: 'Channels' }));
      fireEvent.click(screen.getByRole('button', { name: /Micro voix/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Leave' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByRole('tab', { name: 'Channels', selected: true })).toBeTruthy();
    });

    it('keeps on the stage, without a card, the object chosen in a full screen its icon opened', async () => {
      renderAt(GEAR_PATH);
      const dialog = await enterFullScreen();
      await waitFor(() => expect(scene.open).toHaveBeenCalled());
      act(pickMicOnStage);
      await within(dialog).findByRole('article', { name: 'Micro voix' });
      fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
      await expectThePageAgain();
      expect(screen.queryByRole('article')).toBeNull();
      expect(scene.show.mock.lastCall?.[0]).toMatchObject({ selected: 'lead-voice-mic' });
      fireEvent.click(screen.getByRole('tab', { name: 'Gear' }));
      fireEvent.click(screen.getByRole('button', { name: /^Nobody: / }));
      expect(scene.show.mock.lastCall?.[0]).toMatchObject({ selected: null });
    });
  });
});
