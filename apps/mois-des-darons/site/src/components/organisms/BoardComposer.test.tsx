import type { BoardComponent, BoardContent } from '@domain/board.types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  buildBars,
  buildBoard,
  buildBoardContent,
  buildCrossing,
  buildLight,
  buildNumber,
  buildText,
} from '../../../../test/board-content-utils';
import { BoardComposer } from './BoardComposer';

const NOW = '2027-01-05T11:00:00.000Z';
const MEMBERS = [
  { id: 'm1', pseudo: 'Moustache', goalPoints: 60 },
  { id: 'm2', pseudo: 'Pantoufle', goalPoints: 60 },
];

interface Composing {
  readonly components: readonly BoardComponent[];
  readonly editedId?: string | null;
}

function Harness({ components, editedId = null }: Composing) {
  const [openedId, setOpenedId] = useState(editedId);
  const [isOpened, setIsOpened] = useState(true);
  if (!isOpened) {
    return (
      <button
        type="button"
        onClick={() => {
          setIsOpened(true);
        }}
      >
        Rouvrir
      </button>
    );
  }
  return (
    <BoardComposer
      board={{
        id: 'board',
        authorPseudo: 'Pantoufle',
        version: 'draft',
        versions: ['draft'],
        published: null,
        waiting: null,
        content: buildBoardContent({ components }),
      }}
      now={NOW}
      editedId={openedId}
      onVersionChange={() => undefined}
      onEdit={setOpenedId}
      onEdited={() => {
        setOpenedId(null);
      }}
      onBack={() => {
        setIsOpened(false);
      }}
    />
  );
}

function compose(composing: Composing) {
  const network = { isDown: false };
  const saved: BoardContent[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      if (typeof init?.body === 'string') {
        if (network.isDown) return Promise.reject(new TypeError('Failed to fetch'));
        const draft: BoardContent = JSON.parse(init.body);
        saved.push(draft);
        return Promise.resolve(Response.json({ board: buildBoard({ id: 'board', draft }) }));
      }
      const address = input instanceof Request ? input.url : String(input);
      if (address.endsWith('/api/tasks')) return Promise.resolve(Response.json({ tasks: [] }));
      if (address.endsWith('/api/successes')) {
        return Promise.resolve(Response.json({ successes: [] }));
      }
      const draft = buildBoardContent({ components: composing.components });
      const boards = [buildBoard({ id: 'board', draft })];
      return Promise.resolve(Response.json({ boards, members: MEMBERS }));
    }),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
      }
    >
      <Harness {...composing} />
    </QueryClientProvider>,
  );
  return { network, saved };
}

async function press(name: string | RegExp) {
  await userEvent.click(await screen.findByRole('button', { name }));
}

async function openTab(name: string | RegExp) {
  await userEvent.click(await screen.findByRole('radio', { name }));
}

async function pick(field: string, option: string) {
  await userEvent.selectOptions(await screen.findByRole('combobox', { name: field }), option);
}

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('BoardComposer', () => {
  it('adds a component once its kind is picked, then opens its settings', async () => {
    const { saved } = compose({ components: [] });
    await userEvent.click(
      (await screen.findAllByRole('button', { name: 'Ajouter un composant' }))[0]!,
    );
    await press('Fermer');
    expect(saved).toEqual([]);

    await userEvent.click(screen.getAllByRole('button', { name: 'Ajouter un composant' })[0]!);
    await press('Barres');
    expect(await screen.findByRole('combobox', { name: 'En X' })).toBeTruthy();
    await waitFor(() => {
      expect(saved.at(-1)?.components).toMatchObject([{ kind: 'bars', x: 'member', y: 'points' }]);
    });
  });

  it('offers with one free cell only the kinds that fit', async () => {
    compose({
      components: [
        buildBars({ id: 'a', cells: 4 }),
        buildBars({ id: 'b' }),
        buildNumber({ id: 'c' }),
      ],
    });
    await press('Ajouter un composant');
    const sheet = within(screen.getByRole('dialog'));
    expect(sheet.getByRole<HTMLButtonElement>('button', { name: 'Barres' }).disabled).toBe(true);
    expect(sheet.getByRole<HTMLButtonElement>('button', { name: 'Nombre' }).disabled).toBe(false);
  });

  it('chooses what a chart puts in X, in Y and in colour', async () => {
    const { saved } = compose({ components: [buildBars({ id: 'bars' })], editedId: 'bars' });
    await pick('En X', 'Jour');
    await pick('Couleur', 'Daron');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Cumuler' }));
    await waitFor(() => {
      expect(saved.at(-1)?.components).toEqual([
        buildBars({ id: 'bars', x: 'day', color: 'member', isCumulative: true }),
      ]);
    });
  });

  it('tries another kind and another size, and finds the chart again', async () => {
    const bars = buildBars({ id: 'bars', x: 'weekday', color: 'member' });
    const { saved } = compose({ components: [bars], editedId: 'bars' });
    await openTab('Type');
    await press('Nombre');
    await press('Barres');
    await openTab('Grand');
    await waitFor(() => {
      expect(saved.at(-1)?.components).toEqual([{ ...bars, cells: 4 }]);
    });
    expect(saved.map(({ components }) => components[0]?.kind)).toEqual(['number', 'bars', 'bars']);
  });

  it('keeps only some friends, then everyone again', async () => {
    const number = buildNumber({ id: 'number' });
    const { saved } = compose({ components: [number], editedId: 'number' });
    await openTab('Filtres');
    await press('Moustache');
    await waitFor(() => {
      expect(saved.at(-1)?.components).toEqual([
        { ...number, filters: [{ dimension: 'member', values: ['m1'] }] },
      ]);
    });
    expect(screen.getByRole('radio', { name: /^Filtres.+1/u })).toBeTruthy();
    await pick('Garder par', 'Jour');
    expect(screen.getByRole('button', { name: '5 janvier' })).toBeTruthy();
    await pick('Garder par', 'Daron (1)');
    await press('Tout');
    await waitFor(() => {
      expect(saved.at(-1)?.components).toEqual([number]);
    });
  });

  it('gives a component a slider, tried on the spot', async () => {
    const number = buildNumber({ id: 'number' });
    const { saved } = compose({ components: [number], editedId: 'number' });
    await openTab('Curseur');
    await pick('Faire défiler', 'Jour');
    expect(await screen.findByRole('slider', { name: 'Jour' })).toBeTruthy();
    await openTab('Seulement');
    await waitFor(() => {
      expect(saved.at(-1)?.components).toEqual([
        { ...number, slider: { dimension: 'day', mode: 'only' } },
      ]);
    });
  });

  it('takes a slider back to its end, still, once it runs over something else', async () => {
    const slider = { dimension: 'day', mode: 'only' } as const;
    compose({ components: [buildNumber({ id: 'number', slider })], editedId: 'number' });
    fireEvent.change(await screen.findByRole('slider', { name: 'Jour' }), {
      target: { value: '0' },
    });
    await press('Lecture');
    await openTab('Curseur');
    await pick('Faire défiler', 'Daron');
    expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Daron' }).value).toBe('1');
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  it('writes the condition of a light, and keeps the last number it could read', async () => {
    const light = buildLight({ id: 'light' });
    const { saved } = compose({ components: [light], editedId: 'light' });
    await openTab('≤');
    const threshold = screen.getByLabelText<HTMLInputElement>('Seuil');
    fireEvent.change(threshold, { target: { value: '12,5' } });
    fireEvent.change(threshold, { target: { value: '12,' } });
    expect(threshold.value).toBe('12,');
    fireEvent.blur(threshold);
    expect(threshold.value).toBe('12,5');
    fireEvent.change(screen.getByLabelText('Allumé'), { target: { value: 'Oui' } });
    fireEvent.change(screen.getByLabelText('Éteint'), { target: { value: 'Non' } });
    await press('Retour');
    await press('Retour');
    await waitFor(() => {
      expect(saved.at(-1)?.components).toEqual([
        { ...light, comparison: '<=', threshold: 12.5, onText: 'Oui', offText: 'Non' },
      ]);
    });
  });

  it('writes a text once the typing rests, and nothing for each letter', async () => {
    const text = buildText({ id: 'text', text: '' });
    const { saved } = compose({ components: [text], editedId: 'text' });
    expect(screen.queryByRole('radio', { name: 'Filtres' })).toBeNull();
    await userEvent.type(await screen.findByRole('textbox', { name: 'Texte' }), 'Bravo');
    await waitFor(() => {
      expect(saved.map(({ components }) => components)).toEqual([[{ ...text, text: 'Bravo' }]]);
    });
    await userEvent.click(screen.getByRole('checkbox', { name: 'En affiche' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Titre' }), 'Un');
    await waitFor(() => {
      expect(saved.at(-1)?.components).toEqual([
        { ...text, text: 'Bravo', isPoster: false, title: 'Un' },
      ]);
    });
  });

  it('moves a component one place, and offers no way out of the board', async () => {
    const { saved } = compose({
      components: [
        buildNumber({ id: 'a', title: 'Un' }),
        buildCrossing({ id: 'b', title: 'Deux' }),
      ],
    });
    const earlier = await screen.findByRole<HTMLButtonElement>('button', { name: 'Avancer Un' });
    expect(earlier.disabled).toBe(true);
    await press('Reculer Un');
    await waitFor(() => {
      expect(saved.at(-1)?.components.map(({ id }) => id)).toEqual(['b', 'a']);
    });
    await press('Avancer Un');
    await waitFor(() => {
      expect(saved.at(-1)?.components.map(({ id }) => id)).toEqual(['a', 'b']);
    });
  });

  it('removes a component once it is confirmed', async () => {
    const { saved } = compose({ components: [buildNumber({ id: 'number' })], editedId: 'number' });
    await press('Supprimer ce composant');
    await press('Fermer');
    expect(saved).toEqual([]);
    await press('Supprimer ce composant');
    await press('Supprimer');
    await waitFor(() => {
      expect(saved.at(-1)?.components).toEqual([]);
    });
    expect(screen.getAllByRole('button', { name: 'Ajouter un composant' })).toHaveLength(8);
  });

  it('saves a name still being typed before it deletes the board', async () => {
    const { saved } = compose({ components: [] });
    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Il dort' } });
    expect(saved).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer ce tableau' }));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await vi.waitFor(
      () => {
        expect(saved.map(({ name }) => name)).toEqual(['Il dort']);
      },
      { timeout: 300 },
    );
  });

  it('saves a name still being typed when its author leaves', async () => {
    const { saved } = compose({ components: [] });
    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Il dort' } });
    expect(saved).toEqual([]);
    await press('Retour');
    await waitFor(() => {
      expect(saved.map(({ name }) => name)).toEqual(['Il dort']);
    });
  });

  it('keeps what the network refused, even after a detour, until it is saved', async () => {
    const { network, saved } = compose({ components: [buildNumber({ id: 'number' })] });
    network.isDown = true;
    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Il dort' } });
    await press('Retour');
    await press('Rouvrir');
    expect((await screen.findByRole('alert')).textContent).toContain('Pas de réseau');
    expect(screen.getByLabelText<HTMLInputElement>('Nom').value).toBe('Il dort');

    network.isDown = false;
    await press('Réessayer');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(saved.map(({ name }) => name)).toEqual(['Il dort']);
  });
});
