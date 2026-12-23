// @vitest-environment jsdom
import type { TodoListName } from '@domain/todo-list.core';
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
    title: path,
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
    if (path === '/api/pages/sources/2026/10/02/appel-acme') {
      return jsonResponse(page('sources/2026/10/02/appel-acme', 'Acme attend le devis.'));
    }
    if (path === '/api/pages/engagements/devis-acme') {
      return jsonResponse(
        page('engagements/devis-acme', '# Le devis Acme', {
          sources: '["gmail 1a0f81ddd8619d54", "https://exemple.fr/fil"]',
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

  it('shows the source it came from, its commitment and the commitment sources', async () => {
    stub = serveTodo([]);
    tree = mountDetail();
    const mounted = tree;
    await flushUntil(() => mounted.container.textContent.includes('Acme attend le devis.'));
    await flushUntil(() => mounted.container.textContent.includes('Le devis Acme'));
    expect(mounted.container.querySelector('h1')?.textContent).toBe('Envoyer le devis');
    expect(mounted.container.textContent).toContain('gmail 1a0f81ddd8619d54');
    expect(mounted.container.querySelector('a[href="https://exemple.fr/fil"]')).not.toBeNull();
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
