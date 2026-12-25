import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { MutationCacheInFiringOrder } from './mutation-order.setup';

interface Write {
  readonly name: string;
  readonly turnsBeforeSending?: number;
  readonly scope?: string;
  readonly fails?: boolean;
  readonly neverAnswers?: boolean;
}

function createWrites() {
  const client = new QueryClient({
    mutationCache: new MutationCacheInFiringOrder(),
    defaultOptions: { mutations: { retry: 0, networkMode: 'always' } },
  });
  const sent: string[] = [];
  const fire = (write: Write): Promise<unknown> =>
    client
      .getMutationCache()
      .build(client, {
        scope: { id: write.scope ?? 'tasks-writes' },
        onMutate: async () => {
          for (let turn = 0; turn < (write.turnsBeforeSending ?? 0); turn += 1) {
            await Promise.resolve();
          }
          if (write.fails === true) throw new Error('refused before sending');
        },
        mutationFn: async () => {
          sent.push(write.name);
          if (write.neverAnswers === true) await new Promise(() => undefined);
          return write.name;
        },
      })
      .execute(undefined)
      .catch(() => undefined);
  return { client, sent, fire };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

// @FollowsBlueprint test-pure-unit
describe('the mutation cache in firing order', () => {
  it.each([
    [0, 0],
    [0, 7],
    [7, 0],
    [40, 1],
    [1, 40],
  ])(
    'sends two writes of one tick in the order they were fired, prepared in %i and %i turns',
    async (firstTurns, secondTurns) => {
      const { fire, sent } = createWrites();
      void fire({ name: 'first', turnsBeforeSending: firstTurns });
      void fire({ name: 'second', turnsBeforeSending: secondTurns });
      await settle();
      expect(sent).toEqual(['first', 'second']);
    },
  );

  it('keeps the order across scopes, because two scopes can write under one API root', async () => {
    const { fire, sent } = createWrites();
    void fire({ name: 'create', turnsBeforeSending: 30, scope: 'setlists-writes' });
    void fire({ name: 'append', scope: 'setlist-entry-writes' });
    void fire({ name: 'rename', turnsBeforeSending: 12, scope: 'setlists-writes' });
    await settle();
    expect(sent).toEqual(['create', 'append', 'rename']);
  });

  it('hands every write of one scope over while the first is still unanswered', async () => {
    const { fire, sent } = createWrites();
    void fire({ name: 'first', neverAnswers: true });
    void fire({ name: 'second', neverAnswers: true });
    await settle();
    void fire({ name: 'third' });
    await settle();
    expect(sent).toEqual(['first', 'second', 'third']);
  });

  it('hands two passkey changes over at once, because the disk holds both', async () => {
    const { fire, sent } = createWrites();
    void fire({ name: 'rename', scope: 'me-writes', neverAnswers: true });
    void fire({ name: 'remove', scope: 'me-writes' });
    await settle();
    expect(sent).toEqual(['rename', 'remove']);
  });

  it('goes on after a write that failed before it was sent', async () => {
    const { fire, sent } = createWrites();
    void fire({ name: 'first', turnsBeforeSending: 9, fails: true });
    void fire({ name: 'second' });
    await settle();
    expect(sent).toEqual(['second']);
  });

  it('keeps a visitor vote behind the unanswered one of its scope, because no disk holds it', async () => {
    const { fire, sent } = createWrites();
    void fire({ name: 'vote', scope: 'audience-writes', neverAnswers: true });
    void fire({ name: 'retract', scope: 'audience-writes' });
    void fire({ name: 'task' });
    await settle();
    expect(sent).toEqual(['vote', 'task']);
  });

  it('answers each caller with its own answer', async () => {
    const { fire } = createWrites();
    const answers = await Promise.all([
      fire({ name: 'first', turnsBeforeSending: 5 }),
      fire({ name: 'second' }),
    ]);
    expect(answers).toEqual(['first', 'second']);
  });
});
