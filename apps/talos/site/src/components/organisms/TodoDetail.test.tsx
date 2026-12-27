// @vitest-environment jsdom
import type { TodoListName } from '@domain/todo-list.core';
import { fireEvent, screen } from '@testing-library/react';
import { act } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { openTabAt } from '../../lib/router-history.test-utils';
import { dismissToast } from '../../lib/toast.hook';
import { TodoDetail } from './TodoDetail';
import { ToastViewport } from './ToastViewport';

const TODO_ID = '4e6590b574';
const TODO = {
  id: TODO_ID,
  text: 'Envoyer le devis',
  done: false,
  dueDate: '2026-10-09',
  commitment: 'engagements/devis-acme',
  source: 'sources/2026/10/02/appel-acme.md',
  addedOn: '2026-10-04',
};
const TODO_LINE = '- [ ] Envoyer le devis | ajouté: 2026-10-04';
const restorationSchema = z.object({ line: z.string(), position: z.number() });

function page(path: string, markdown: string, frontMatter: Record<string, string> = {}) {
  return {
    path,
    title: 'Le devis Acme',
    type: 'page',
    frontMatter,
    markdown,
    outgoingLinks: [],
    incomingLinks: [],
  };
}

function serveTodo(restorations: unknown[], prefix = '/api/todos'): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === prefix) return jsonResponse({ items: [TODO] });
    if (path === `${prefix}/${TODO_ID}` && request.method === 'DELETE') {
      return jsonResponse({ todo: TODO, line: TODO_LINE, position: 0 });
    }
    if (path === `${prefix}/restorations`) {
      restorations.push(restorationSchema.parse(await request.json()));
      return jsonResponse(TODO, 201);
    }
    if (path === '/api/pages/engagements/devis-acme') {
      return jsonResponse(
        page('engagements/devis-acme', '# Le devis Acme', {
          sources:
            '["gmail 1a0f81ddd8619d54", "https://exemple.fr/fil", "sources/2026/10/02/appel-acme"]',
        }),
      );
    }
    return jsonResponse({ error: 'Page introuvable.' }, 404);
  });
}

const TODO_HREF = `/liste/${TODO_ID}`;

function mountDetail(
  list: TodoListName = 'main',
  paths: readonly [string, ...string[]] = ['/liste', TODO_HREF],
): MountedTree {
  openTabAt(paths);
  return mountWithClient(
    createIsolatedQueryClient(),
    <BrowserRouter>
      <Routes>
        <Route path="/liste" element={<p>liste</p>} />
        <Route path="/todos" element={<p>toutes les todos</p>} />
        <Route path="/liste/:id" element={<TodoDetail id={TODO_ID} list={list} />} />
      </Routes>
      <ToastViewport />
    </BrowserRouter>,
  );
}

function findButton(tree: MountedTree, text: string): HTMLButtonElement | undefined {
  return [...tree.container.querySelectorAll('button')].find((button) =>
    button.textContent.includes(text),
  );
}

describe('the detail of a todo', () => {
  let stub: FetchStub | undefined;
  let tree: MountedTree | undefined;

  afterEach(() => {
    tree?.unmount();
    stub?.restore();
    dismissToast();
  });

  it('shows its commitment, then its source and the commitment sources in one tab, each once', async () => {
    stub = serveTodo([]);
    tree = mountDetail();
    const mounted = tree;
    await flushUntil(() => mounted.container.textContent.includes('Le devis Acme'));
    expect(mounted.container.textContent.split('Le devis Acme')).toHaveLength(2);
    expect(mounted.container.querySelector('h1')?.textContent).toBe('Envoyer le devis');
    expect(mounted.container.textContent).not.toContain('gmail 1a0f81ddd8619d54');
    act(() => {
      findButton(mounted, 'Sources')?.click();
    });
    expect([...mounted.container.querySelectorAll('li')].map((row) => row.textContent)).toEqual([
      'sources/2026/10/02/appel-acme',
      'gmail 1a0f81ddd8619d54',
      'https://exemple.fr/fil',
    ]);
    expect(
      mounted.container.querySelector('a[href="/brain/page/sources/2026/10/02/appel-acme"]'),
    ).not.toBeNull();
    expect(mounted.container.textContent).not.toContain('Le devis Acme');
    expect(mounted.container.querySelector('a[href="https://exemple.fr/fil"]')).not.toBeNull();
  });

  it('caps a long title by the height of the screen, so the commitment stays in view', async () => {
    stub = serveTodo([]);
    tree = mountDetail();
    const mounted = tree;
    await flushUntil(() => mounted.container.textContent.includes('Le devis Acme'));
    const title = mounted.container.querySelector('h1')?.closest('[data-long-text]');
    expect(title?.textContent).toBe('Envoyer le devis');
    expect(title?.parentElement?.className).toContain('var(--screen-frame-height)');
    expect(title?.parentElement?.className).toContain(',9rem)');
  });

  it('gives a long title the free room of the screen when no commitment is under it', async () => {
    const { commitment: _commitment, source: _source, ...alone } = TODO;
    stub = stubFetch(async () => await Promise.resolve(jsonResponse({ items: [alone] })));
    tree = mountDetail();
    const mounted = tree;
    await flushUntil(() => mounted.container.querySelector('h1') !== null);
    const room = mounted.container.querySelector('h1')?.closest('[data-long-text]')?.parentElement;
    expect(room?.className).toContain('max-h-[max(3rem,calc(var(--screen-frame-height)-');
  });

  it('draws no tab when the todo has a source and no commitment', async () => {
    const { commitment: _commitment, ...unnamed } = TODO;
    const todo = { ...unnamed, pageTitles: { 'sources/2026/10/02/appel-acme': 'Appel avec Acme' } };
    stub = stubFetch(async () => await Promise.resolve(jsonResponse({ items: [todo] })));
    tree = mountDetail();
    const mounted = tree;
    await flushUntil(
      () => mounted.container.querySelector('section[aria-label="Sources"] li') !== null,
    );
    expect(mounted.container.querySelector('[role="group"]')).toBeNull();
    expect(mounted.container.querySelector('li')?.textContent).toBe('Appel avec Acme');
  });

  it('puts the date of the edit form on its own line, above the two buttons', async () => {
    stub = serveTodo([]);
    tree = mountDetail();
    const mounted = tree;
    await flushUntil(() => findButton(mounted, 'Modifier') !== undefined);
    act(() => {
      findButton(mounted, 'Modifier')?.click();
    });
    const date = mounted.container.querySelector('input[type="date"]');
    const buttons = findButton(mounted, 'Enregistrer')?.parentElement;
    expect(date?.className).toContain('w-full');
    expect(buttons?.contains(date)).toBe(false);
    expect(buttons?.textContent).toBe('AnnulerEnregistrer');
  });

  it('gives back the text of an edit the network refused', async () => {
    stub = stubFetch(async (request) => {
      if (request.method === 'PATCH') throw new TypeError('Failed to fetch');
      const isList = new URL(request.url).pathname === '/api/todos';
      return isList
        ? jsonResponse({ items: [TODO] })
        : jsonResponse({ error: 'Introuvable.' }, 404);
    });
    tree = mountDetail();
    const mounted = tree;
    await flushUntil(() => findButton(mounted, 'Modifier') !== undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Envoyer le devis signé' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await flushUntil(() => screen.queryByRole('alert') !== null);
    await flushUntil(() => screen.queryByRole('textbox') !== null);
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('Envoyer le devis signé');
  });

  it('deletes the todo, goes back, and restores it in place from the toast', async () => {
    const restorations: unknown[] = [];
    stub = serveTodo(restorations);
    tree = mountDetail();
    const mounted = tree;
    await flushUntil(() => findButton(mounted, 'Supprimer') !== undefined);
    act(() => {
      findButton(mounted, 'Supprimer')?.click();
    });
    await flushUntil(() => findButton(mounted, 'Annuler') !== undefined);
    await flushUntil(() => mounted.container.textContent.includes('liste'));
    expect(mounted.container.textContent).toContain('Supprimée');
    act(() => {
      findButton(mounted, 'Annuler')?.click();
    });
    await flushUntil(() => restorations.length === 1);
    expect(restorations).toEqual([{ line: TODO_LINE, position: 0 }]);
  });

  it('reads and restores a work todo through the work list routes', async () => {
    const restorations: unknown[] = [];
    stub = serveTodo(restorations, '/api/work-todos');
    tree = mountDetail('work');
    const mounted = tree;
    await flushUntil(() => findButton(mounted, 'Supprimer') !== undefined);
    expect(mounted.container.querySelector('h1')?.textContent).toBe('Envoyer le devis');
    act(() => {
      findButton(mounted, 'Supprimer')?.click();
    });
    await flushUntil(() => findButton(mounted, 'Annuler') !== undefined);
    act(() => {
      findButton(mounted, 'Annuler')?.click();
    });
    await flushUntil(() => restorations.length === 1);
    expect(restorations).toEqual([{ line: TODO_LINE, position: 0 }]);
  });

  it('lands on its list after deleting a todo opened directly', async () => {
    stub = serveTodo([]);
    tree = mountDetail('main', [TODO_HREF]);
    const mounted = tree;
    await flushUntil(() => findButton(mounted, 'Supprimer') !== undefined);
    act(() => {
      findButton(mounted, 'Supprimer')?.click();
    });
    await flushUntil(() => mounted.container.textContent.includes('toutes les todos'));
    expect(`${window.location.pathname}${window.location.search}`).toBe('/todos?list=main');
  });

  it('lands on its list with the back arrow when opened directly', async () => {
    stub = serveTodo([], '/api/work-todos');
    tree = mountDetail('work', [TODO_HREF]);
    const mounted = tree;
    await flushUntil(() => findButton(mounted, 'Supprimer') !== undefined);
    act(() => {
      mounted.container.querySelector<HTMLButtonElement>('button[aria-label="Retour"]')?.click();
    });
    await flushUntil(() => mounted.container.textContent.includes('toutes les todos'));
    expect(`${window.location.pathname}${window.location.search}`).toBe('/todos?list=work');
  });
});
