// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

  it('says what was refused, and names the control that drops the change', () => {
    const onDismiss = vi.fn();
    const { container } = render(
      <RefusedChangeNotice
        change={REFUSAL}
        onDismiss={onDismiss}
        onSendAgain={() => undefined}
        onShown={() => undefined}
      />,
    );
    expect(container.textContent).toContain('The server refused a change.');
    expect(container.textContent).toContain('Tasks · Strings\nTwo sets');
    expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith('key-1');
  });

  it('says that a change set aside was not saved, never that it was refused, and offers to send it again', () => {
    const onSendAgain = vi.fn();
    const { container } = render(
      <RefusedChangeNotice
        change={{ ...REFUSAL, typedTexts: [], canSendAgain: true }}
        onDismiss={() => undefined}
        onSendAgain={onSendAgain}
        onShown={() => undefined}
      />,
    );
    expect(container.textContent).toContain('A change was not saved.');
    expect(container.textContent).not.toContain('refused');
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
      const [, whole] = screen.getAllByText(`Tasks · ${title}`);
      expect(whole?.closest('.line-clamp-2')).toBeNull();
    });

    it('does not repeat behind Show a title told whole above', () => {
      restores.push(stubLayout({ clientHeight: 40, scrollHeight: 40 }));
      showAlone({ ...deletion, typedTexts: ['Strings'] });
      fireEvent.click(screen.getByRole('button', { name: 'Show' }));
      expect(screen.getAllByText(`Tasks · ${title}`)).toHaveLength(1);
    });
  });
});
