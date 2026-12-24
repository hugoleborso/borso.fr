import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestContext, requestJson, signIn } from '../../../test/app-utils';
import { runWithWritesToTableHeld, truncateAllTables } from '../../../test/database-utils';
import {
  readMemoryEvents,
  readStateKeys,
  seedMemoryInDatabase,
  writeMemory,
} from '../../../test/memory-fixture';

beforeEach(async () => {
  await truncateAllTables();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-05T08:00:00Z'));
  return () => {
    vi.useRealTimers();
  };
});

const STORED_ID = 'a1b2c3d4e5';
const STORED_UUID = '0f3c2a1b-4d5e-4f60-8a7b-9c0d1e2f3a4b';

async function countTodosNamed(text: string): Promise<number> {
  const { app } = buildTestContext();
  const listed: { items: { text: string }[] } = await (
    await requestJson(app, '/api/todos', { cookie: await signIn() })
  ).json();
  return listed.items.filter((todo) => todo.text === text).length;
}

// @FollowsBlueprint test-back-e2e
describe('the todo routes', () => {
  beforeEach(async () => {
    await seedMemoryInDatabase();
  });

  it('lists the stored todos with their ids, the work list apart', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const personal: { items: unknown[] } = await (
      await requestJson(app, '/api/todos', { cookie })
    ).json();
    expect(personal.items[0]).toEqual({
      id: STORED_ID,
      text: 'Envoyer le devis à Acme',
      done: false,
      dueDate: '2026-10-07',
      commitment: 'engagements/2026-10-07-devis-acme',
      addedOn: '2026-10-04',
    });
    const work: { items: { text: string }[] } = await (
      await requestJson(app, '/api/work-todos', { cookie })
    ).json();
    expect(work.items.map((todo) => todo.text)).toEqual(['Relire la recette Acme']);
  });

  it('adds, checks and edits a todo as the PWA, with one event each', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const created = await requestJson(app, '/api/todos', {
      method: 'POST',
      body: { text: 'Réserver la salle', dueDate: '2026-10-09' },
      cookie,
    });
    expect(created.status).toBe(201);
    const todo: { id: string; addedOn: string } = await created.json();
    expect(todo.addedOn).toBe('2026-10-05');
    const duplicate = await requestJson(app, '/api/todos', {
      method: 'POST',
      body: { text: 'Réserver la salle' },
      cookie,
    });
    expect(duplicate.status).toBe(409);
    const checked = await requestJson(app, `/api/todos/${STORED_UUID}`, {
      method: 'PATCH',
      body: { done: true, dueDate: null },
      cookie,
    });
    expect(await checked.json()).toMatchObject({
      id: STORED_UUID,
      done: true,
      doneOn: '2026-10-05',
    });
    const pwaEvents = (await readMemoryEvents()).filter((event) => event.actor === 'pwa');
    expect(pwaEvents.map((event) => event.operation)).toEqual(['todo.add', 'todo.update']);
  });

  it('removes a todo with its line and position, then puts it back where it was', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const removed = await requestJson(app, `/api/todos/${STORED_ID}`, { method: 'DELETE', cookie });
    const removal: { line: string; position: number } = await removed.json();
    expect(removal).toMatchObject({
      line: '- [ ] Envoyer le devis à Acme | échéance: 2026-10-07 | engagement: engagements/2026-10-07-devis-acme | ajouté: 2026-10-04 | priorite: haute',
      position: 0,
    });
    const remaining: { items: { id: string }[] } = await (
      await requestJson(app, '/api/todos', { cookie })
    ).json();
    expect(remaining.items.map((todo) => todo.id)).toEqual([STORED_UUID]);
    const restored = await requestJson(app, '/api/todos/restorations', {
      method: 'POST',
      body: removal,
      cookie,
    });
    expect(restored.status).toBe(201);
    expect(await restored.json()).toMatchObject({ id: STORED_ID });
    const again = await requestJson(app, '/api/todos/restorations', {
      method: 'POST',
      body: removal,
      cookie,
    });
    expect(again.status).toBe(409);
    const listed: { items: { id: string }[] } = await (
      await requestJson(app, '/api/todos', { cookie })
    ).json();
    expect(listed.items.map((todo) => todo.id)).toEqual([STORED_ID, STORED_UUID]);
  });

  it('restores a line the memory never held as a new todo', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/work-todos/restorations', {
      method: 'POST',
      body: { line: '- [ ] Appeler Acme | ajouté: 2026-10-03', position: 0 },
      cookie: await signIn(),
    });
    expect(await response.json()).toMatchObject({ text: 'Appeler Acme', addedOn: '2026-10-03' });
  });

  it('keeps one todo when the same line the memory never held is restored twice at once', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const restore = async () =>
      await requestJson(app, '/api/work-todos/restorations', {
        method: 'POST',
        body: { line: '- [ ] Appeler Acme | ajouté: 2026-10-03', position: 0 },
        cookie,
      });
    const [first, second] = await runWithWritesToTableHeld('memory_todo', 2, () =>
      Promise.all([restore(), restore()]),
    );
    expect([first.status, second.status]).toStrictEqual([201, 201]);
    const work: { items: { text: string }[] } = await (
      await requestJson(app, '/api/work-todos', { cookie })
    ).json();
    expect(work.items.filter((todo) => todo.text === 'Appeler Acme')).toHaveLength(1);
  });

  it('adds one todo when the same one is sent twice at once, and refuses the other', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const add = async () =>
      await requestJson(app, '/api/todos', {
        method: 'POST',
        body: { text: 'Appeler Acme' },
        cookie,
      });
    const answers = await runWithWritesToTableHeld('memory_todo', 2, () =>
      Promise.all([add(), add()]),
    );
    expect(
      answers.map((answer) => answer.status).toSorted((left, right) => left - right),
    ).toStrictEqual([201, 409]);
    const refused = answers.find((answer) => answer.status === 409);
    expect(await refused?.json()).toStrictEqual(await (await add()).json());
    expect(await countTodosNamed('Appeler Acme')).toBe(1);
  });

  it('gives one text to one of two todos renamed to it at once', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const add = async (text: string): Promise<string> => {
      const added: { id: string } = await (
        await requestJson(app, '/api/todos', { method: 'POST', body: { text }, cookie })
      ).json();
      return added.id;
    };
    const ids = [await add('Un'), await add('Deux')];
    const rename = async (id: string) =>
      await requestJson(app, `/api/todos/${id}`, {
        method: 'PATCH',
        body: { text: 'Trois' },
        cookie,
      });
    const answers = await runWithWritesToTableHeld('memory_todo', 2, () =>
      Promise.all(ids.map(rename)),
    );
    expect(
      answers.map((answer) => answer.status).toSorted((left, right) => left - right),
    ).toStrictEqual([200, 409]);
    expect(await countTodosNamed('Trois')).toBe(1);
  });

  it('ticks one of two same todos, and takes no claim on the list for it', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const twin = { op: 'todo.add', list: 'personal', text: 'Appeler', addedOn: '2026-10-05' };
    await writeMemory(
      [
        { ...twin, id: 'aaaaaaaaaa' },
        { ...twin, id: 'bbbbbbbbbb' },
      ],
      'twins',
    );
    const ticked = await requestJson(app, '/api/todos/aaaaaaaaaa', {
      method: 'PATCH',
      body: { done: true },
      cookie,
    });
    expect(ticked.status).toBe(200);
    expect(await readStateKeys()).not.toContain('todos.claimed_at.personal');
  });

  it('keeps one todo when it is added while the same line is restored', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const answers = await runWithWritesToTableHeld('memory_todo', 2, () =>
      Promise.all([
        requestJson(app, '/api/todos', { method: 'POST', body: { text: 'Appeler' }, cookie }),
        requestJson(app, '/api/todos/restorations', {
          method: 'POST',
          body: { line: '- [ ] Appeler | ajouté: 2026-10-05', position: 0 },
          cookie,
        }),
      ]),
    );
    expect(
      answers.map((answer) => answer.status).toSorted((left, right) => left - right),
    ).toStrictEqual([201, 409]);
    expect(await countTodosNamed('Appeler')).toBe(1);
  });

  it('restores a line as a new todo when an edited todo already holds its id, leaving that one as is', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const restoration = { line: '- [ ] Appeler Acme | ajouté: 2026-10-03', position: 0 };
    const firstRestore = await requestJson(app, '/api/work-todos/restorations', {
      method: 'POST',
      body: restoration,
      cookie,
    });
    const first: { id: string } = await firstRestore.json();
    await requestJson(app, `/api/work-todos/${first.id}`, {
      method: 'PATCH',
      body: { text: 'Appeler Acme lundi' },
      cookie,
    });
    const again = await requestJson(app, '/api/work-todos/restorations', {
      method: 'POST',
      body: restoration,
      cookie,
    });
    expect(again.status).toBe(201);
    expect(await again.json()).not.toMatchObject({ id: first.id });
    const work: { items: { id: string; text: string }[] } = await (
      await requestJson(app, '/api/work-todos', { cookie })
    ).json();
    expect(work.items.find((todo) => todo.id === first.id)?.text).toBe('Appeler Acme lundi');
    expect(work.items.filter((todo) => todo.text === 'Appeler Acme')).toHaveLength(1);
  });

  it('restores a line whose commitment was deleted as a todo with no commitment', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/work-todos/restorations', {
      method: 'POST',
      body: {
        line: '- [ ] Relancer Acme | engagement: engagements/2099-01-01-supprime',
        position: 0,
      },
      cookie: await signIn(),
    });
    expect(response.status).toBe(201);
    expect(await response.json()).not.toHaveProperty('commitment');
  });

  it('answers 404 for a todo of the other list', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, `/api/work-todos/${STORED_ID}`, {
      method: 'PATCH',
      body: { done: true },
      cookie: await signIn(),
    });
    expect(response.status).toBe(404);
  });

  it('answers 404 for an unknown task', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/todos/0000000000', {
      method: 'PATCH',
      body: { done: true },
      cookie: await signIn(),
    });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Tâche introuvable.' });
  });

  it('refuses an identifier that is not one', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/todos/pas-un-id', {
      method: 'PATCH',
      body: { done: true },
      cookie: await signIn(),
    });
    expect(response.status).toBe(400);
  });

  it('answers 404 when deleting an unknown task, and 400 for a line that is not one', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const deletion = await requestJson(app, '/api/todos/0000000000', { method: 'DELETE', cookie });
    expect(deletion.status).toBe(404);
    const restoration = await requestJson(app, '/api/todos/restorations', {
      method: 'POST',
      body: { line: '# Todo', position: 0 },
      cookie,
    });
    expect(restoration.status).toBe(400);
  });
});
