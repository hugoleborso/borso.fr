import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';

function SessionProbe(): JSX.Element {
  const location = useLocation();
  return <p>{`${location.search} by ${useNavigationType()}`}</p>;
}

interface SeededSong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly tonalityStart: string | null;
}

const order = vi.hoisted(() => ({
  songs: new Array<SeededSong>(),
  entries: {
    data: {
      entries: [
        { id: 'entry-1', setlistId: 'set-1', songId: 'song-1', position: 0, energy: null },
        { id: 'entry-2', setlistId: 'set-1', songId: 'song-2', position: 1, energy: null },
      ],
    },
    isError: false,
    isFetchedAfterMount: false,
  },
  updateEntry: vi.fn<(variables: unknown, options: { onError: () => void }) => void>(),
  reorder: vi.fn<(variables: unknown, options: { onError: () => void }) => void>(),
}));

vi.mock('../../lib/queries/setlists.queries', () => ({
  useSetlist: () => ({ data: { setlist: { id: 'set-1', name: 'Concert' } }, isLoading: false }),
}));

vi.mock('../../lib/queries/setlist-entries.queries', () => ({
  useSetlistEntriesToReorder: () => order.entries,
  useReorderSetlist: () => ({ mutate: order.reorder }),
  useUpdateSetlistEntry: () => ({ mutate: order.updateEntry }),
}));

vi.mock('../../lib/queries/setlist-breaks.queries', () => ({
  useSetlistBreaks: () => ({ data: { breaks: [] } }),
  useBreaksFollowingEntries: () => ({ followReorder: () => vi.fn() }),
}));

vi.mock('../../lib/queries/songs.queries', () => ({
  useSongsList: () => ({ data: { songs: order.songs }, isLoading: false }),
}));

const { SetlistOrderPage } = await import('./SetlistOrderPage');

const ROW_HEIGHT_PX = 60;

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// @FollowsBlueprint test-component-render
describe('SetlistOrderPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    order.entries.isError = false;
    order.entries.isFetchedAfterMount = false;
    order.updateEntry.mockReset();
    order.reorder.mockReset();
    order.songs = [];
    vi.restoreAllMocks();
  });

  function renderPage(address = '/setlists/set-1/order'): void {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={[address]}>
          <Routes>
            <Route path="/setlists/:setlistId/order" element={<SetlistOrderPage />} />
          </Routes>
        </MemoryRouter>,
      );
    });
  }

  it('offers no row to drag while the order on screen is a saved copy the server has not confirmed', () => {
    renderPage();
    expect(container.querySelectorAll('li')).toHaveLength(0);
  });

  it('offers the rows once the server answered after the page opened', () => {
    order.entries.isFetchedAfterMount = true;
    renderPage();
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });

  it('pins the energy curve in the header, so the rows alone scroll', () => {
    order.entries.isFetchedAfterMount = true;
    renderPage();
    const header = container.querySelector('header');
    expect(header?.textContent).toContain('Energy curve');
    expect(header?.querySelector('li')).toBeNull();
  });

  it('says the order could not be loaded instead of offering the saved copy', () => {
    order.entries.isError = true;
    renderPage();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.querySelectorAll('li')).toHaveLength(0);
  });

  function readExitPaths(): readonly (string | null)[] {
    const links = [...container.querySelectorAll('a')];
    return links.map((link) => link.getAttribute('href'));
  }

  it('leaves to the setlist, or to the session that opened the screen', () => {
    order.entries.isFetchedAfterMount = true;
    renderPage();
    expect(new Set(readExitPaths())).toEqual(new Set(['/setlists/set-1']));
    act(() => root.unmount());
    root = createRoot(container);
    renderPage('/setlists/set-1/order?back=%2Fsessions%2Fsession-1');
    expect(new Set(readExitPaths())).toEqual(new Set(['/sessions/session-1']));
  });

  it('steps back to the session it came from on Done, keeping the view chosen there', () => {
    order.entries.isFetchedAfterMount = true;
    vi.stubGlobal('navigation', {
      currentEntry: { index: 1 },
      entries: () => [
        { url: 'https://pragma.borso.fr/sessions/session-1?view=songs' },
        { url: 'https://pragma.borso.fr/setlists/set-1/order' },
      ],
    });
    act(() => {
      root.render(
        <MemoryRouter
          initialEntries={[
            '/sessions/session-1?view=songs',
            '/setlists/set-1/order?back=%2Fsessions%2Fsession-1',
          ]}
          initialIndex={1}
        >
          <Routes>
            <Route path="/setlists/:setlistId/order" element={<SetlistOrderPage />} />
            <Route path="/sessions/:sessionId" element={<SessionProbe />} />
          </Routes>
        </MemoryRouter>,
      );
    });
    const done = Array.from(container.querySelectorAll('a')).find(
      (link) => link.textContent === 'Done',
    );
    act(() => {
      done?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    });
    vi.unstubAllGlobals();
    expect(container.textContent).toContain('?view=songs by POP');
  });

  it('writes the new order through the reorder route as soon as a row is dropped', async () => {
    order.entries.isFetchedAfterMount = true;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function placeRow(
      this: Element,
    ) {
      const row = this.closest('li');
      const index = row === null ? 0 : [...container.querySelectorAll('li')].indexOf(row);
      return DOMRect.fromRect({
        x: 0,
        y: index * ROW_HEIGHT_PX,
        width: 300,
        height: ROW_HEIGHT_PX,
      });
    });
    renderPage();
    const [handle] = container.querySelectorAll<HTMLButtonElement>(
      'button[aria-label="Drag to reorder"]',
    );
    handle?.focus();
    for (const code of ['Space', 'ArrowDown', 'Space']) {
      await act(async () => {
        (document.activeElement ?? handle)?.dispatchEvent(
          new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, bubbles: true }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
    expect(order.reorder).toHaveBeenCalledExactlyOnceWith(
      { setlistId: 'set-1', entryIds: ['entry-2', 'entry-1'] },
      expect.objectContaining({ onError: expect.any(Function) }),
    );
  });

  it('saves the energy changed on a row, and says so when the save fails', () => {
    order.entries.isFetchedAfterMount = true;
    renderPage();
    const meter = container.querySelector('[role="slider"]');
    act(() => {
      meter?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(order.updateEntry).toHaveBeenCalledExactlyOnceWith(
      { setlistId: 'set-1', entryId: 'entry-1', energy: 6 },
      expect.objectContaining({ onError: expect.any(Function) }),
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();
    const [, options] = order.updateEntry.mock.calls[0] ?? [];
    act(() => {
      options?.onError();
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      'The change was not saved. Check the connection and try again.',
    );
  });

  function seedTwoSongsAndCopyOrder(writeText: ReturnType<typeof vi.fn>): void {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    order.songs = [
      { id: 'song-1', title: 'Take Five', artist: 'Dave Brubeck', tonalityStart: 'Ebm' },
      { id: 'song-2', title: 'So What', artist: 'Miles Davis', tonalityStart: null },
    ];
    order.entries.isFetchedAfterMount = true;
    renderPage();
    const copy = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Copy order',
    );
    act(() => {
      copy?.click();
    });
  }

  it('copies the running order with each key, and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    seedTwoSongsAndCopyOrder(writeText);
    await act(async () => {
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      '1. Take Five — Dave Brubeck (Ebm)\n2. So What — Miles Davis',
    );
    const feedback = container.querySelector('p[role]');
    expect([feedback?.getAttribute('role'), feedback?.textContent]).toEqual(['status', 'Copied!']);
  });

  it('says the order could not be copied when the browser refuses', async () => {
    seedTwoSongsAndCopyOrder(vi.fn().mockRejectedValue(new Error('denied')));
    await act(async () => {
      await Promise.resolve();
    });
    const feedback = container.querySelector('p[role]');
    expect([feedback?.getAttribute('role'), feedback?.textContent]).toEqual([
      'alert',
      'The running order could not be copied to the clipboard.',
    ]);
  });
});
