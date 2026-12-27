// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import type { ToldRefusal } from '../../lib/band/told-refusals.core';
import { stubLayout } from './layout.test-utils';
import { RefusedChangeNotice } from './RefusedChangeNotice';
import { RefusedChanges } from './RefusedChanges';

const REFUSAL = {
  key: 'key-1',
  refusedAt: 1,
  deleted: null,
  root: 'tasks',
  isDeletion: false,
  typedTexts: ['Strings', 'Two sets'],
  typedNumbers: [],
  canSendAgain: false,
} as const;

// @FollowsBlueprint test-component-render
describe('the notice of a refused change', () => {
  afterEach(cleanup);

  it('names the thing a refused change was about, then what was typed, and names the control that drops the change', () => {
    const onDismiss = vi.fn();
    const { container } = render(
      <RefusedChangeNotice
        change={{ ...REFUSAL, name: 'Rent a van' }}
        onDismiss={onDismiss}
        onSendAgain={() => undefined}
        onShown={() => undefined}
      />,
    );
    expect(screen.getByText('Tasks · Rent a van')).toBeTruthy();
    expect(container.textContent).toContain('Rent a vanStrings\nTwo sets');
    expect(container.textContent).not.toContain('The server refused a change.');
    expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith('key-1');
  });

  it('says that a change set aside was not saved, never that it was refused, and offers to send it again', () => {
    const onSendAgain = vi.fn();
    render(
      <RefusedChanges
        refused={[{ ...REFUSAL, typedTexts: [], canSendAgain: true }]}
        onDismiss={() => undefined}
        onSendAgain={onSendAgain}
        onShown={() => undefined}
      />,
    );
    expect(screen.getByRole('alert').textContent).toBe('A change was not saved. Tasks');
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(document.body.textContent).not.toContain('refused');
    fireEvent.click(screen.getByRole('button', { name: 'Send again' }));
    expect(onSendAgain).toHaveBeenCalledExactlyOnceWith('key-1');
  });

  it('names a refused deletion', () => {
    const deletion = { ...REFUSAL, isDeletion: true, typedTexts: [] };
    const { container } = render(
      <RefusedChangeNotice
        change={deletion}
        onDismiss={() => undefined}
        onSendAgain={() => undefined}
        onShown={() => undefined}
      />,
    );
    expect(container.textContent).toContain('Tasks · Delete');
  });

  it('names each number typed, so it can be entered again', () => {
    const typedNumbers = [
      { name: 'capacity', values: [321] },
      { name: 'friendsCountPerMember', values: [2, 5] },
    ] as const;
    const { container } = render(
      <RefusedChangeNotice
        change={{ ...REFUSAL, typedNumbers }}
        onSendAgain={vi.fn()}
        onShown={() => undefined}
        onDismiss={vi.fn()}
      />,
    );
    expect(container.textContent).toContain('Two sets\nCapacity 321\nFriends per member 2, 5');
  });

  it('offers to drop a lone refusal with nothing typed, never to show an empty line', () => {
    const onDismiss = vi.fn();
    render(
      <RefusedChanges
        refused={[{ ...REFUSAL, isDeletion: true, typedTexts: [] }]}
        onDismiss={onDismiss}
        onSendAgain={() => undefined}
        onShown={() => undefined}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('Tasks · Delete');
    expect(screen.queryByRole('button', { name: 'Show' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith('key-1');
  });

  it('keeps the buttons of a deletion set aside behind Show, so the sentence stays short', () => {
    const onSendAgain = vi.fn();
    render(
      <RefusedChanges
        refused={[{ ...REFUSAL, isDeletion: true, typedTexts: [], canSendAgain: true }]}
        onDismiss={() => undefined}
        onSendAgain={onSendAgain}
        onShown={() => undefined}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send again' }));
    expect(onSendAgain).toHaveBeenCalledExactlyOnceWith('key-1');
  });

  it('names the thing of each of two refused changes behind Show, under one sentence', () => {
    const mashup = { ...REFUSAL, root: 'songs', name: 'Last Call', typedTexts: [] };
    const artist = { ...mashup, key: 'key-2', name: 'Naima', typedTexts: ['Ohm'] };
    render(
      <RefusedChanges
        refused={[mashup, artist]}
        onDismiss={() => undefined}
        onSendAgain={() => undefined}
        onShown={() => undefined}
      />,
    );
    expect(screen.getByRole('alert').textContent).toBe('2 changes were not saved.');
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    const lines = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(lines.map((line) => within(line).getByText(/^Songs · /u).textContent)).toEqual([
      'Songs · Last Call',
      'Songs · Naima',
    ]);
    expect(screen.getByText('Ohm')).toBeTruthy();
    expect(document.body.textContent).not.toContain('The server refused a change.');
    expect(document.body.textContent.split('not saved')).toHaveLength(2);
  });

  it.each([
    [
      'a Deezer track another song holds',
      { error: 'deezer-track-taken', songId: 'song-2', songTitle: 'One More Time' },
      'This Deezer track already belongs to another song in the catalog: One More Time',
    ],
    [
      'an inspiration another member deleted',
      { error: 'inspiration-not-found' },
      'This inspiration cannot be found.',
    ],
    [
      'a composition another member deleted',
      { error: 'composition-not-found' },
      'This composition cannot be found.',
    ],
    [
      'a lane another member removed',
      { error: 'lane-not-found' },
      'Another member changed this sketch. It was reloaded.',
    ],
    [
      'an inspiration a sketch uses',
      { error: 'inspiration-in-use', sketches: [{ compositionId: 'compo-1', title: 'Runaway' }] },
      'Used by Runaway. Remove its clips there first.',
    ],
  ])('gives the reason of %s, folded or not', (_case, refusedWith, reason) => {
    const change = { ...REFUSAL, typedTexts: ['a', 'b', 'c'], refusedWith };
    render(
      <MemoryRouter>
        <RefusedChanges
          refused={[change]}
          onDismiss={() => undefined}
          onSendAgain={() => undefined}
          onShown={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert').textContent).toContain(reason);
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(document.body.textContent.split(reason)).toHaveLength(2);
  });
  it.each([
    ['an edit', false, ['So What'], 'A change was not saved. Deleted: Songs · Creep'],
    ['a deletion', true, [], 'Already deleted: Songs · Creep'],
  ] as const)(
    'names what somebody else deleted under %s, notes it is shown, and only closes',
    (_case, isDeletion, typedTexts, sentence) => {
      const onShown = vi.fn();
      const deleted = {
        ...REFUSAL,
        root: 'songs',
        isDeletion,
        typedTexts,
        deleted: { name: 'Creep' },
      };
      const controls = { onShown, onDismiss: vi.fn(), onSendAgain: vi.fn() };
      const refusedWith = { error: 'inspiration-not-found' };
      const { rerender } = render(
        <RefusedChanges refused={[{ ...deleted, refusedWith }]} {...controls} />,
      );
      expect(screen.getByRole('alert').textContent).toBe(sentence);
      expect(onShown).toHaveBeenCalledWith('key-1');
      onShown.mockClear();
      const others = [
        { ...deleted, key: 'key-2' },
        { ...REFUSAL, key: 'key-3' },
      ];
      rerender(<RefusedChanges refused={others} {...controls} />);
      expect(onShown).not.toHaveBeenCalled();
      const unfold = screen.queryByRole('button', { expanded: false });
      if (unfold !== null) fireEvent.click(unfold);
      expect(document.body.textContent).toContain(sentence);
      expect(onShown.mock.calls.every(([key]) => key === 'key-2')).toBe(true);
      expect(onShown).toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Close this message' }));
      expect(controls.onDismiss).toHaveBeenCalledExactlyOnceWith('key-2');
    },
  );

  describe('about a deleted thing whose title is very long', () => {
    const title = 'W'.repeat(256);
    const deletion: ToldRefusal = {
      ...REFUSAL,
      isDeletion: true,
      typedTexts: [],
      deleted: { name: title },
    };
    const restores: (() => void)[] = [];

    afterEach(() => {
      for (const restore of restores.splice(0)) restore();
    });

    function stubLayoutBeside(readHeight: (isBesideShow: boolean) => number): void {
      restores.push(stubLayout({ clientHeight: 40 }));
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
        configurable: true,
        get(this: HTMLElement) {
          const bar = this.closest('p')?.parentElement;
          const isCrossStandingIn =
            this.hasAttribute('data-measured') && bar?.querySelector('[inert]') != null;
          return readHeight(bar?.querySelector('[aria-expanded]') != null && !isCrossStandingIn);
        },
      });
      restores.push(() => Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight'));
    }

    function showAlone(change: ToldRefusal): void {
      render(
        <RefusedChanges
          refused={[change]}
          onDismiss={vi.fn()}
          onSendAgain={vi.fn()}
          onShown={vi.fn()}
        />,
      );
    }

    it('cuts the whole message after two lines, and gives it whole behind Show', () => {
      restores.push(stubLayout({ clientHeight: 40, scrollHeight: 200 }));
      showAlone(deletion);
      const [shortened] = screen.getAllByText(`Tasks · ${title}`);
      const message = shortened?.closest('.line-clamp-2');
      expect(message?.textContent).toBe(`Already deleted: Tasks · ${title}`);
      fireEvent.click(screen.getByRole('button', { name: 'Show' }));
      const whole = screen.getByText(`Tasks · ${title}`);
      expect(whole.closest('.line-clamp-2')).toBeNull();
      expect(document.body.textContent.split('Already deleted:')).toHaveLength(2);
    });

    it('gives a name of sixty characters whole behind Show, with each text drawn once', () => {
      restores.push(stubLayout({ clientHeight: 40, scrollHeight: 60 }));
      const name = 'The Mashup Both Members Reordered To Two Different Orders Ok';
      showAlone({ ...REFUSAL, root: 'songs', name, typedTexts: [] });
      expect(screen.getByRole('alert').textContent).toBe(
        `The server refused a change. Songs · ${name}`,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Show' }));
      expect(screen.getByText(`Songs · ${name}`).closest('.line-clamp-2')).toBeNull();
      expect(screen.getByRole('alert').textContent).toBe('The server refused a change.');
      expect(document.body.textContent.split('Songs')).toHaveLength(2);
      fireEvent.click(screen.getByRole('button', { name: 'Show' }));
      expect(screen.getByRole('alert').textContent).toBe(
        `The server refused a change. Songs · ${name}`,
      );
    });

    it('takes the form its width gives, whatever form it had before', () => {
      let isFontLoaded = false;
      stubLayoutBeside((isBesideShow) => (isFontLoaded && !isBesideShow ? 40 : 60));
      const name = 'The Setlist Two Members Reordered To Two Different Orders Ok';
      showAlone({ ...REFUSAL, root: 'setlists', name, typedTexts: [] });
      expect(screen.getByRole('button', { name: 'Show' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Drop this change' })).toBeNull();
      isFontLoaded = true;
      act(() => void document.fonts.dispatchEvent(new Event('loadingdone')));
      expect(screen.queryByRole('button', { name: 'Show' })).toBeNull();
      expect(screen.getAllByRole('button', { name: 'Drop this change' })).toHaveLength(1);
      expect(screen.getByRole('alert').textContent).toBe(
        `The server refused a change. Setlists · ${name}`,
      );
    });

    it('keeps Show where the message is cut beside the cross, whatever room it has beside Show', () => {
      stubLayoutBeside((isBesideShow) => (isBesideShow ? 40 : 60));
      showAlone({ ...REFUSAL, typedTexts: [] });
      expect(screen.getByRole('button', { name: 'Show' })).toBeTruthy();
    });

    it('does not repeat behind Show a title told whole above', () => {
      restores.push(stubLayout({ clientHeight: 40, scrollHeight: 40 }));
      showAlone({ ...deletion, typedTexts: ['Strings'] });
      fireEvent.click(screen.getByRole('button', { name: 'Show' }));
      expect(screen.getAllByText(`Tasks · ${title}`)).toHaveLength(1);
    });
  });
});
