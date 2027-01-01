import { MAXIMUM_FOCUS_ITEMS } from '@domain/focus.core';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildTestContext, requestJson, signIn, TEST_SECRETS } from '../../../test/app-utils';
import {
  holdWritesToTable,
  runSecondWhileFirstWaitsOnHold,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { LONGEST_RUN_MILLISECONDS } from '../memory/memory-changes-response.core';
import { listRecentEvents } from '../memory/memory.repository';
import { runTakingBatchKey } from '../memory/memory-change-batch.repository';

const MAC = { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` };
const ALICE = 'second-brain/personnes/alice-martin';
const ACME = 'second-brain/organisations/acme';
const COMMITMENT = 'engagements/2026-10-05-devis-acme';

async function postChanges(operations: unknown[], idempotencyKey = `cle-${String(Math.random())}`) {
  const { app } = buildTestContext();
  return await requestJson(app, '/api/agent/changes', {
    method: 'POST',
    headers: MAC,
    body: {
      idempotencyKey,
      actor: 'routine:nuit',
      runId: 'run-1',
      summary: 'scan de nuit',
      operations,
    },
  });
}

const exportedTablesSchema = z.object({ tables: z.record(z.string(), z.unknown()) });

const changeAnswerSchema = z.looseObject({ replayed: z.boolean() });

async function readChangeAnswer(answer: Response): Promise<z.infer<typeof changeAnswerSchema>> {
  return changeAnswerSchema.parse(await answer.json());
}

async function getJson(path: string): Promise<unknown> {
  const { app } = buildTestContext();
  const response = await requestJson(app, path, { headers: MAC });
  return await response.json();
}

const SEED = [
  { op: 'verb.add', name: 'client', description: 'relation commerciale', linkLength: 'long' },
  {
    op: 'entity.upsert',
    slug: ALICE,
    kind: 'personne',
    title: 'Alice Martin',
    summary: 'Directrice chez Acme',
    body: '# Alice Martin\n\n## Faits\n\n## Relations\n\n',
    attributes: { type: 'personne', email: 'alice@acme.test' },
    closeness: 3,
  },
  {
    op: 'entity.upsert',
    slug: ACME,
    kind: 'organisation',
    title: 'Acme',
    body: '# Acme\n\nCliente : [[second-brain/personnes/alice-martin]]\n',
  },
  { op: 'alias.add', slug: ALICE, kind: 'alias', value: 'Élodie' },
  { op: 'fact.add', slug: ALICE, key: 'ville', value: 'Lyon', since: '2026-09' },
  { op: 'relation.add', from: ACME, verb: 'client', to: ALICE, since: '2026' },
  {
    op: 'commitment.upsert',
    slug: COMMITMENT,
    status: 'ouvert',
    action: 'Envoyer le devis',
    due: '2026-01-05',
    attributes: Object.fromEntries([
      ['type', 'engagement'],
      ['statut', 'ouvert'],
    ]),
    body: '# Devis Acme\n',
  },
  { op: 'relation.add', from: COMMITMENT, verb: 'client', to: ACME },
  {
    op: 'todo.add',
    list: 'personal',
    text: 'Envoyer le devis',
    commitmentSlug: COMMITMENT,
    id: 'a1b2c3d4e5',
  },
  { op: 'document.write', slug: 'preferences/redaction', content: 'Court.' },
  { op: 'state.set', key: 'cursors', value: { gmail: '2026-10-15' } },
  {
    op: 'source.add',
    slug: 'sources/2026/10/04/appel-acme',
    content: 'Appel Acme',
    metadata: { encodage: 'base64' },
  },
];

const LONGEST_HOOK_OUTPUT = 10_000;

async function claimBatchLeftUnfinished(appliedAt: Date) {
  const unfinished = {
    applied: 0,
    replayed: false,
    results: [],
    chunks: [{ from: 0, to: SEED.length - 1, committed: false }],
    error: 'lot interrompu avant la fin',
  };
  const batch = {
    idempotencyKey: 'nuit-1',
    actor: 'routine:nuit',
    appliedAt,
    result: JSON.stringify(unfinished),
  };
  await runTakingBatchKey(batch, async () => {
    await Promise.resolve();
  });
  return unfinished;
}

// @FollowsBlueprint test-back-e2e
describe('/api/agent', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('refuses a caller without a known token', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/agent/status', {
      headers: { authorization: 'Bearer faux' },
    });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'jeton invalide' });
  });

  it('applies a batch, records one event per operation, and replays the same key without writing', async () => {
    const response = await postChanges(SEED, 'nuit-1');
    expect(response.status).toBe(200);
    const applied = await response.json();
    expect(applied).toMatchObject({
      applied: SEED.length,
      replayed: false,
      chunks: [{ from: 0, to: SEED.length - 1, committed: true }],
    });
    const replay = await (await postChanges(SEED, 'nuit-1')).json();
    expect(replay).toMatchObject({ applied: SEED.length, replayed: true });
    const status = await getJson('/api/agent/status');
    expect(status).toMatchObject({
      cutover: 'git',
      tokenName: 'mac',
      counts: {
        entities: 2,
        facts: 1,
        relations: 2,
        aliases: 1,
        commitments: 1,
        todos: 1,
        events: SEED.length,
      },
    });
  });

  it('applies a batch once when two sends of it land at once, the later answering as a replay', async () => {
    const answers = await runWithWritesToTableHeld(
      'memory_change_batch',
      2,
      async () => await Promise.all([postChanges(SEED, 'nuit-1'), postChanges(SEED, 'nuit-1')]),
    );
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    const bodies = await Promise.all(answers.map(readChangeAnswer));
    const [first, later] = bodies.toSorted(
      (left, right) => Number(left.replayed) - Number(right.replayed),
    );
    expect(first).toMatchObject({ applied: SEED.length, replayed: false });
    expect(later).toEqual({ ...first, replayed: true });
    expect(await getJson('/api/agent/status')).toMatchObject({
      counts: { facts: 1, relations: 2, events: SEED.length },
    });
  });

  it('applies a batch of several transactions once when two sends of it land at once', async () => {
    const operations = Array.from({ length: 300 }, (_unused, index) => ({
      op: 'focus.replace',
      items: [{ title: `Sujet ${String(index)}` }],
    }));
    const answers = await runWithWritesToTableHeld(
      'memory_change_batch',
      2,
      async () =>
        await Promise.all([postChanges(operations, 'focus'), postChanges(operations, 'focus')]),
    );
    const bodies = await Promise.all(answers.map(readChangeAnswer));
    const [first, later] = bodies.toSorted(
      (left, right) => Number(left.replayed) - Number(right.replayed),
    );
    expect(first).toMatchObject({
      applied: 300,
      replayed: false,
      chunks: [{ committed: true }, { committed: true }],
    });
    expect(later).toEqual({ ...first, replayed: true });
    expect(await getJson('/api/agent/status')).toMatchObject({ counts: { events: 300 } });
  });

  it('answers a batch whose run stopped half way with what it wrote, without writing again', async () => {
    const interrupted = await claimBatchLeftUnfinished(
      new Date(Date.now() - LONGEST_RUN_MILLISECONDS),
    );
    const answer = await postChanges(SEED, 'nuit-1');
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ ...interrupted, replayed: true });
    expect(await getJson('/api/agent/status')).toMatchObject({ counts: { events: 0 } });
  });

  it('asks to send again a batch that may still be running, without calling it interrupted', async () => {
    await claimBatchLeftUnfinished(new Date());
    const answer = await postChanges(SEED, 'nuit-1');
    expect(answer.status).toBe(429);
    expect(await answer.json()).toEqual({ error: 'lot en cours : renvoie le même appel' });
    expect(await getJson('/api/agent/status')).toMatchObject({ counts: { events: 0 } });
  });

  it('lists the events of one call in the order of its operations, latest first', async () => {
    await postChanges(SEED, 'nuit-1');
    const events = await listRecentEvents(SEED.length);
    expect(events.map((event) => event.operation)).toEqual(
      SEED.map((operation) => operation.op).toReversed(),
    );
  });

  it('keeps no batch of a call that was refused, so its key can be sent again', async () => {
    const refused = [{ op: 'fact.add', slug: ALICE, value: 'Lyon' }];
    expect((await postChanges(refused, 'nuit-1')).status).toBe(404);
    expect(await (await postChanges(SEED, 'nuit-1')).json()).toMatchObject({ replayed: false });
  });

  it('rejects the whole call on one invalid operation, naming it', async () => {
    const response = await postChanges([SEED[0], { op: 'entity.upsert', slug: ALICE }]);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: 'opération invalide', operationIndex: 1 });
    expect(await getJson('/api/agent/status')).toMatchObject({ counts: { events: 0 } });
  });

  it('rejects a secret anywhere in the call', async () => {
    const response = await postChanges([
      { op: 'document.write', slug: 'etat/notes', content: 'token ghp_abcdefghijklmnopqrstu' },
    ]);
    expect(response.status).toBe(400);
  });

  it('refuses a relation with an unknown verb and an operation on a missing page, writing nothing', async () => {
    const unknownVerb = await postChanges([
      { op: 'relation.add', from: ALICE, verb: 'ami_de', to: ACME },
    ]);
    expect(unknownVerb.status).toBe(400);
    const missing = await postChanges([{ op: 'fact.add', slug: ALICE, value: 'Lyon' }]);
    expect(missing.status).toBe(404);
  });

  it('renders a page as its file, with incoming and outgoing links', async () => {
    await postChanges(SEED);
    const page = await getJson(`/api/agent/page?slug=${ALICE}`);
    expect(page).toEqual({
      slug: ALICE,
      type: 'entity',
      markdown:
        '---\ntype: personne\nemail: alice@acme.test\nproximite: 3\n---\n# Alice Martin\n\n## Faits\n\n- ville: Lyon | depuis: 2026-09\n## Relations\n\n',
      outgoing: [],
      incoming: [ACME],
    });
    expect(await getJson(`/api/agent/page?slug=${COMMITMENT}`)).toMatchObject({
      type: 'commitment',
      outgoing: [],
    });
    const { app } = buildTestContext();
    expect(
      (await requestJson(app, '/api/agent/page?slug=second-brain/nulle-part', { headers: MAC }))
        .status,
    ).toBe(404);
  });

  it('closes a fact into the history and updates a todo', async () => {
    const seeded = await (await postChanges(SEED)).json();
    const factId = seeded.results.find((result: { op: string }) => result.op === 'fact.add').id;
    await postChanges([
      { op: 'fact.close', id: factId, until: '2026-10' },
      { op: 'todo.update', id: 'a1b2c3d4e5', done: true },
      { op: 'commitment.status', slug: COMMITMENT, status: 'fait', note: 'devis envoyé' },
    ]);
    const page = await getJson(`/api/agent/page?slug=${ALICE}`);
    expect(page).toMatchObject({
      markdown: expect.stringContaining(
        "## Historique\n\n- ville: Lyon | depuis: 2026-09 | jusqu'à: 2026-10\n",
      ),
    });
    expect(await getJson('/api/agent/lint')).toMatchObject({
      issues: expect.not.arrayContaining([
        expect.objectContaining({ code: 'todo-commitment-mismatch' }),
      ]),
    });
  });

  it('stores a page without the lines of its computed sections, their headings kept', async () => {
    const response = await postChanges([
      {
        op: 'entity.upsert',
        slug: ALICE,
        kind: 'personne',
        title: 'Alice Martin',
        body: '# Alice\n\n## Faits\n\n- ville: Lyon\n## Comprend\n\n- [[second-brain/projets/potager]]\n## Faits récents\n\n- 2026-11-02 | [[second-brain/projets/potager]] | fèves commandées\n',
      },
    ]);
    expect(await getJson('/api/agent/export')).toMatchObject({
      tables: {
        memory_entity: [
          { slug: ALICE, body: '# Alice\n\n## Faits\n\n## Comprend\n\n## Faits récents\n\n' },
        ],
      },
    });
    expect(response.status).toBe(200);
  });

  it('archives a page and removes a todo by a flag, deleting no row', async () => {
    await postChanges(SEED);
    const response = await postChanges([
      { op: 'entity.archive', slug: ACME },
      { op: 'todo.remove', id: 'a1b2c3d4e5' },
    ]);
    expect(response.status).toBe(200);
    expect(await getJson('/api/agent/export')).toMatchObject({
      tables: {
        memory_entity: expect.arrayContaining([
          expect.objectContaining({ slug: ACME, archived: true }),
          expect.objectContaining({ slug: ALICE, archived: false }),
        ]),
        memory_todo: [expect.objectContaining({ id: 'a1b2c3d4e5', removed: true })],
      },
    });
  });

  it('tags a todo through the extra of todo.update, keeping its id and its other pairs', async () => {
    await postChanges([
      {
        op: 'todo.add',
        list: 'personal',
        text: 'Remplir le formulaire',
        id: 'f6a7b8c9d0',
        extra: [['priorite', 'haute']],
      },
    ]);
    const tagged = await postChanges([
      {
        op: 'todo.update',
        id: 'f6a7b8c9d0',
        extra: [
          ['sujet', 'second-brain/projets/revue-atlas'],
          ['pret_lien', 'https://example.com/formulaire'],
          ['pret_recap', 'Formulaire rempli, reste à signer'],
        ],
      },
    ]);
    expect(tagged.status).toBe(200);
    const { app } = buildTestContext();
    const todos = await requestJson(app, '/api/todos', { cookie: await signIn() });
    expect(await todos.json()).toMatchObject({
      items: [
        {
          id: 'f6a7b8c9d0',
          text: 'Remplir le formulaire',
          topic: 'second-brain/projets/revue-atlas',
          ready: {
            link: 'https://example.com/formulaire',
            recap: 'Formulaire rempli, reste à signer',
          },
        },
      ],
    });
    expect(await getJson('/api/agent/export')).toMatchObject({
      tables: {
        memory_todo: [
          expect.objectContaining({
            id: 'f6a7b8c9d0',
            extra: [
              ['priorite', 'haute'],
              ['sujet', 'second-brain/projets/revue-atlas'],
              ['pret_lien', 'https://example.com/formulaire'],
              ['pret_recap', 'Formulaire rempli, reste à signer'],
            ],
          }),
        ],
      },
    });
  });

  it('keeps both pairs when two todo.update extra land on one todo at once', async () => {
    await postChanges([{ op: 'todo.add', list: 'personal', text: 'Relire', id: 'f6a7b8c9d0' }]);
    const [topicTag, readyTag] = await runWithWritesToTableHeld('memory_todo', 2, () =>
      Promise.all([
        postChanges([
          { op: 'todo.update', id: 'f6a7b8c9d0', extra: [['sujet', 'second-brain/projets/a']] },
        ]),
        postChanges([
          { op: 'todo.update', id: 'f6a7b8c9d0', extra: [['pret_lien', 'https://example.com/b']] },
        ]),
      ]),
    );
    expect([topicTag.status, readyTag.status]).toStrictEqual([200, 200]);
    expect(await getJson('/api/agent/export')).toMatchObject({
      tables: {
        memory_todo: [
          expect.objectContaining({
            id: 'f6a7b8c9d0',
            extra: expect.arrayContaining([
              ['sujet', 'second-brain/projets/a'],
              ['pret_lien', 'https://example.com/b'],
            ]),
          }),
        ],
      },
    });
  });

  it.each([
    ['until', { op: 'fact.add', slug: ALICE, value: 'Lyon', since: '2026-09', until: '2026-05' }],
    [
      'until',
      { op: 'relation.add', from: ALICE, verb: 'client', to: ACME, since: '2026', until: '2025' },
    ],
    [
      'expiresOn',
      {
        op: 'proposal.upsert',
        slug: 'propositions/relire',
        category: 'outil',
        status: 'proposee',
        title: 'Relire',
        priority: 'P1',
        createdOn: '2026-10-16',
        expiresOn: '2026-10-01',
        body: 'Relire',
      },
    ],
  ])(
    'refuses a period that ends before it starts, on %s, and stores nothing of %o',
    async (field, operation) => {
      await postChanges(SEED);
      const { tables } = exportedTablesSchema.parse(await getJson('/api/agent/export'));
      const refused = await postChanges([operation]);
      expect(refused.status).toBe(400);
      expect(await refused.json()).toMatchObject({
        operationIndex: 0,
        issues: [{ path: [field] }],
      });
      expect(await getJson('/api/agent/export')).toMatchObject({ tables });
    },
  );

  it('refuses a todo.add extra pair holding a separator and stores no todo', async () => {
    const refused = await postChanges([
      {
        op: 'todo.add',
        list: 'personal',
        text: 'Relire',
        id: 'f6a7b8c9d0',
        extra: [['pret_recap', 'a | b']],
      },
    ]);
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ error: 'opération invalide', operationIndex: 0 });
    expect(await getJson('/api/agent/export')).toMatchObject({ tables: { memory_todo: [] } });
  });

  it('refuses a todo.update extra pair holding a separator, naming the operation', async () => {
    await postChanges([{ op: 'todo.add', list: 'personal', text: 'Relire', id: 'f6a7b8c9d0' }]);
    const refused = await postChanges([
      { op: 'state.set', key: 'cursors', value: {} },
      { op: 'todo.update', id: 'f6a7b8c9d0', extra: [['pret_recap', 'a | b']] },
    ]);
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({
      error: 'opération invalide',
      operationIndex: 1,
    });
  });

  it('searches accent- and case-insensitively, title and alias first', async () => {
    await postChanges(SEED);
    expect(await getJson('/api/agent/search?q=elodie')).toEqual({
      items: [
        {
          slug: ALICE,
          type: 'entity',
          title: 'Alice Martin',
          excerpt: 'Élodie',
          matchedIn: 'alias',
        },
      ],
    });
  });

  it('walks the graph and finds a path', async () => {
    await postChanges(SEED);
    expect(await getJson(`/api/agent/graph/neighbours?slug=${ALICE}&depth=2`)).toMatchObject({
      nodes: [{ slug: ALICE }, { slug: ACME }, { slug: COMMITMENT }],
    });
    expect(await getJson(`/api/agent/graph/path?from=${ALICE}&to=${COMMITMENT}`)).toEqual({
      path: [
        { slug: ALICE, via: null },
        { slug: ACME, via: { verb: 'client', direction: 'in' } },
        { slug: COMMITMENT, via: { verb: 'client', direction: 'in' } },
      ],
    });
  });

  it('serves the names it judges, and every column it serves is one a query may read', async () => {
    const { app } = buildTestContext();
    const answer = await requestJson(app, '/api/agent/shape', { headers: MAC });
    const { markdown } = z.object({ markdown: z.string() }).parse(await answer.json());
    const tables = [...markdown.matchAll(/^- (memory_\w+) : (.*)$/gm)];
    expect(tables).toHaveLength(17);
    expect(markdown.length).toBeLessThan(LONGEST_HOOK_OUTPUT);
    expect(markdown).toContain('- memory_draft : slug, channel, recipients, subject (null)');
    expect(markdown).toContain('due? (string | null)');
    for (const [, table, described = ''] of tables) {
      const columns = described.split(/(?: \([^)]*\))?(?:, |$)/).filter(Boolean);
      const query = `SELECT ${columns.join(', ')} FROM ${table ?? ''} LIMIT 1`;
      const read = await requestJson(app, '/api/agent/sql', {
        method: 'POST',
        headers: MAC,
        body: { query },
      });
      expect(await read.json()).toMatchObject({ columns });
    }
  });

  it('answers a read-only select and refuses anything else', async () => {
    await postChanges(SEED);
    const { app } = buildTestContext();
    const select = await requestJson(app, '/api/agent/sql', {
      method: 'POST',
      headers: MAC,
      body: { query: 'select slug from memory_entity order by slug' },
    });
    expect(await select.json()).toEqual({
      columns: ['slug'],
      rows: [[ACME], [ALICE]],
      truncated: false,
    });
    const arrays = await requestJson(app, '/api/agent/sql', {
      method: 'POST',
      headers: MAC,
      body: {
        query:
          'select array_agg(slug order by slug), array[1, null], array[true], array[\'{"a":1}\'::jsonb] from memory_entity',
      },
    });
    expect(await arrays.json()).toMatchObject({
      rows: [[[ACME, ALICE], [1, null], [true], [{ a: 1 }]]],
    });
    const unusualArrays = await requestJson(app, '/api/agent/sql', {
      method: 'POST',
      headers: MAC,
      body: {
        query:
          "select array['NaN'::float8, 'Infinity', 1.5], '[0:1]={1,2}'::int[], array[9007199254740993::int8]",
      },
    });
    expect(await unusualArrays.json()).toMatchObject({
      rows: [[[null, null, 1.5], [[1, 2]], ['9007199254740993']]],
    });
    const write = await requestJson(app, '/api/agent/sql', {
      method: 'POST',
      headers: MAC,
      body: { query: 'delete from memory_entity' },
    });
    expect(write.status).toBe(400);
    const broken = await requestJson(app, '/api/agent/sql', {
      method: 'POST',
      headers: MAC,
      body: { query: 'select nope from memory_entity' },
    });
    expect(broken.status).toBe(400);
  });

  it('serves the context, the documents, the state and the export', async () => {
    await postChanges(SEED);
    const context = await getJson('/api/agent/context?budget=100000');
    expect(context).toMatchObject({
      markdown: expect.stringContaining('### preferences/redaction\n\nCourt.'),
    });
    expect(await getJson('/api/agent/document?slug=preferences/redaction')).toEqual({
      slug: 'preferences/redaction',
      content: 'Court.',
      contentType: 'markdown',
    });
    expect(await getJson('/api/agent/state?key=cursors')).toEqual({
      key: 'cursors',
      value: { gmail: '2026-10-15' },
    });
    const exported = await getJson('/api/agent/export');
    expect(exported).toMatchObject({
      tables: { memory_state: [{ key: 'cursors', value: { gmail: '2026-10-15' } }] },
    });
    const { app } = buildTestContext();
    const compressed = await app.request('/api/agent/export', {
      headers: { ...MAC, 'Accept-Encoding': 'gzip' },
    });
    expect(compressed.headers.get('Content-Encoding')).toBe('gzip');
    expect((await requestJson(app, '/api/agent/state?key=absent', { headers: MAC })).status).toBe(
      404,
    );
    expect(
      (await requestJson(app, '/api/agent/document?slug=absent', { headers: MAC })).status,
    ).toBe(404);
  });

  it('gathers each list of the memory in the context, in its own order', async () => {
    const written = await postChanges([
      { op: 'focus.replace', items: [{ title: 'Premier' }, { title: 'Second' }] },
      { op: 'todo.add', list: 'personal', text: 'Arroser' },
      { op: 'todo.add', list: 'work', text: 'Relire' },
      { op: 'commitment.upsert', slug: 'engagements/devis', status: 'ouvert', action: 'Envoyer' },
      { op: 'entity.upsert', slug: 'second-brain/personnes/zoe', kind: 'personne', title: 'Zoé' },
      { op: 'entity.upsert', slug: 'second-brain/personnes/alix', kind: 'personne', title: 'Alix' },
      { op: 'state.set', key: 'cursors', value: { gmail: '2026-10-15' } },
    ]);
    expect(written.status).toBe(200);
    const { markdown } = z
      .object({ markdown: z.string() })
      .parse(await getJson('/api/agent/context?budget=100000'));
    const positions = [
      '## Focus',
      'Premier',
      'Second',
      '## Todo',
      'Arroser',
      '## Todo taff',
      'Relire',
      '## Engagements ouverts',
      'Envoyer',
      '## État',
      '2026-10-15',
      '## Derniers événements',
      'state.set',
      '## Index',
      'Alix',
      'Zoé',
    ].reduce<number[]>(
      (found, text) => [...found, markdown.indexOf(text, (found.at(-1) ?? 0) + 1)],
      [],
    );
    expect(positions).not.toContain(-1);
  });

  it('switches the cutover flag through a state change', async () => {
    await postChanges([{ op: 'state.set', key: 'cutover', value: 'database' }]);
    expect(await getJson('/api/agent/status')).toMatchObject({ cutover: 'database' });
  });

  it('renames a page everywhere and refuses a taken slug', async () => {
    await postChanges(SEED);
    const renamed = 'second-brain/personnes/alice-durand';
    expect((await postChanges([{ op: 'entity.rename', from: ALICE, to: renamed }])).status).toBe(
      200,
    );
    expect(await getJson(`/api/agent/page?slug=${ACME}`)).toMatchObject({ outgoing: [renamed] });
    expect((await postChanges([{ op: 'entity.rename', from: renamed, to: ACME }])).status).toBe(
      409,
    );
  });

  it('appends a line to a document through POST /api/agent/changes, creating it when missing', async () => {
    const first = await postChanges([
      { op: 'document.append', slug: 'etat/frictions', line: '- un' },
    ]);
    expect(await first.json()).toMatchObject({ results: [{ status: 'created' }] });
    await postChanges([{ op: 'document.write', slug: 'etat/notes', content: 'sans fin' }]);

    const second = await postChanges([
      { op: 'document.append', slug: 'etat/frictions', line: '- deux' },
      { op: 'document.append', slug: 'etat/notes', line: 'suite' },
    ]);

    expect(await second.json()).toMatchObject({
      results: [{ status: 'updated' }, { status: 'updated' }],
    });
    expect(await getJson('/api/agent/document?slug=etat/frictions')).toEqual({
      slug: 'etat/frictions',
      content: '- un\n- deux\n',
      contentType: 'markdown',
    });
    expect(await getJson('/api/agent/document?slug=etat/notes')).toMatchObject({
      content: 'sans fin\nsuite\n',
    });
  });

  it('keeps both lines of two appends sent at once', async () => {
    await Promise.all([
      postChanges([{ op: 'document.append', slug: 'etat/frictions', line: '- un' }]),
      postChanges([{ op: 'document.append', slug: 'etat/frictions', line: '- deux' }]),
    ]);

    const { content } = z
      .object({ content: z.string() })
      .parse(await getJson('/api/agent/document?slug=etat/frictions'));
    expect(content.split('\n').toSorted()).toEqual(['', '- deux', '- un']);
  });

  it('refuses a line holding a newline and writes nothing', async () => {
    const refused = await postChanges([
      { op: 'document.append', slug: 'etat/frictions', line: 'un\ndeux' },
    ]);

    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ operationIndex: 0 });
    expect(
      (
        await requestJson(buildTestContext().app, '/api/agent/document?slug=etat/frictions', {
          headers: MAC,
        })
      ).status,
    ).toBe(404);
  });
});

interface ExportedDraft {
  slug: string;
  status: string;
  subject: string | null;
  removed: boolean | null;
}

async function readStoredDrafts(): Promise<ExportedDraft[]> {
  const exported: { tables: { memory_draft: ExportedDraft[] } } = z
    .object({
      tables: z.object({
        memory_draft: z.array(
          z.object({
            slug: z.string(),
            status: z.string(),
            subject: z.string().nullable(),
            removed: z.boolean().nullable(),
          }),
        ),
      }),
    })
    .parse(await getJson('/api/agent/export'));
  return exported.tables.memory_draft;
}

async function countDeleteEvents(): Promise<number> {
  const events = z
    .object({
      tables: z.object({
        memory_event: z.array(z.object({ operation: z.string(), objectType: z.string() })),
      }),
    })
    .parse(await getJson('/api/agent/export')).tables.memory_event;
  return events.filter(
    (event) => event.operation === 'draft.delete' && event.objectType === 'draft',
  ).length;
}

describe('the draft.delete operation', () => {
  const DRAFT = 'etat/brouillons/2026-10-04-cafe';
  const UPSERT = {
    op: 'draft.upsert',
    slug: DRAFT,
    channel: 'gmail',
    recipients: 'Alice Martin',
    subject: 'Un café ?',
    status: 'pret',
    createdOn: '2026-10-04',
    body: 'Bonjour Alice, un café la semaine prochaine ?',
  };

  beforeEach(async () => {
    await truncateAllTables();
    await postChanges([UPSERT]);
  });

  it('flags the draft removed with one event, deleting no row', async () => {
    const response = await postChanges([{ op: 'draft.delete', slug: DRAFT }]);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      results: [{ op: 'draft.delete', status: 'updated' }],
    });
    expect(await readStoredDrafts()).toMatchObject([{ slug: DRAFT, removed: true }]);
    expect(await countDeleteEvents()).toBe(1);
    expect(
      (await requestJson(buildTestContext().app, `/api/agent/page?slug=${DRAFT}`, { headers: MAC }))
        .status,
    ).toBe(404);
  });

  it('answers unchanged without an event for a draft already removed', async () => {
    await postChanges([{ op: 'draft.delete', slug: DRAFT }]);
    const again = await postChanges([{ op: 'draft.delete', slug: DRAFT }]);
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({
      results: [{ op: 'draft.delete', status: 'unchanged' }],
    });
    expect(await countDeleteEvents()).toBe(1);
  });

  it('lints a link to a removed draft as broken', async () => {
    const linking = {
      op: 'entity.upsert',
      slug: 'second-brain/organisations/acme',
      kind: 'organisation',
      title: 'Acme',
      body: `# Acme\n\nBrouillon : [[${DRAFT}]]\n`,
    };
    await postChanges([linking]);
    const brokenToDraft = expect.objectContaining({
      code: 'broken-link',
      message: `[[${DRAFT}]] introuvable`,
    });
    expect(await getJson('/api/agent/lint')).toMatchObject({
      issues: expect.not.arrayContaining([brokenToDraft]),
    });
    await postChanges([{ op: 'draft.delete', slug: DRAFT }]);
    expect(await getJson('/api/agent/lint')).toMatchObject({
      issues: expect.arrayContaining([brokenToDraft]),
    });
  });

  it('answers 404 for a draft the memory does not hold', async () => {
    const response = await postChanges([{ op: 'draft.delete', slug: 'etat/brouillons/inconnu' }]);
    expect(response.status).toBe(404);
  });

  it('refuses a status change on a removed draft, and keeps it removed through an upsert', async () => {
    await postChanges([{ op: 'draft.delete', slug: DRAFT }]);
    const status = await postChanges([{ op: 'draft.status', slug: DRAFT, status: 'envoye' }]);
    expect(await readStoredDrafts()).toMatchObject([
      { slug: DRAFT, status: 'pret', removed: true },
    ]);
    expect(status.status).toBe(404);
    const upsert = await postChanges([{ ...UPSERT, subject: 'Un thé ?' }]);
    expect(upsert.status).toBe(200);
    expect(await readStoredDrafts()).toMatchObject([
      { slug: DRAFT, subject: 'Un thé ?', removed: true },
    ]);
  });

  it('keeps both a status change and a removal sent at once on one draft', async () => {
    const [sent, removed] = await runWithWritesToTableHeld('memory_draft', 2, () =>
      Promise.all([
        postChanges([{ op: 'draft.status', slug: DRAFT, status: 'envoye' }]),
        postChanges([{ op: 'draft.delete', slug: DRAFT }]),
      ]),
    );
    expect(removed.status).toBe(200);
    const [stored] = await readStoredDrafts();
    expect(stored?.removed).toBe(true);
    expect(stored?.status).toBe(sent.status === 200 ? 'envoye' : 'pret');
  });
});

describe('the focus.replace operation', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('stores the topic of an item and blanks every other rank up to eight', async () => {
    await postChanges([
      {
        op: 'focus.replace',
        items: [{ title: 'Livrer la revue Atlas', topic: 'second-brain/projets/revue-atlas' }],
      },
    ]);
    const { app } = buildTestContext();
    const focus = await requestJson(app, '/api/focus', { cookie: await signIn() });
    expect(await focus.json()).toMatchObject({
      items: [{ title: 'Livrer la revue Atlas', topic: 'second-brain/projets/revue-atlas' }],
    });
    expect(await getJson('/api/agent/export')).toMatchObject({
      tables: {
        memory_focus_item: [
          { rank: 1, topic: 'second-brain/projets/revue-atlas' },
          ...Array.from({ length: MAXIMUM_FOCUS_ITEMS - 1 }, (_unused, index) => ({
            rank: index + 2,
            title: '',
            topic: null,
          })),
        ],
      },
    });
  });
});

const exportedCommitmentTablesSchema = z.object({
  tables: z.object({
    memory_commitment: z.array(z.object({ slug: z.string() })),
    memory_relation: z.array(
      z.object({ id: z.string(), fromSlug: z.string(), toSlug: z.string() }),
    ),
    memory_todo: z.array(z.object({ id: z.string(), commitmentSlug: z.string().nullable() })),
    memory_event: z.array(
      z.object({
        operation: z.string(),
        objectType: z.string(),
        objectId: z.string(),
        before: z.unknown(),
        after: z.unknown(),
      }),
    ),
  }),
});

const deletedCommitmentSchema = z.object({
  slug: z.string(),
  action: z.string().nullable(),
  body: z.string(),
  relations: z.array(z.object({ id: z.string() })),
  todoIds: z.array(z.string()),
});

async function readCommitmentTables() {
  return exportedCommitmentTablesSchema.parse(await getJson('/api/agent/export')).tables;
}

describe('the commitment.delete operation', () => {
  const INCOMING = { op: 'relation.add', from: ALICE, verb: 'client', to: COMMITMENT };

  beforeEach(async () => {
    await truncateAllTables();
    await postChanges([...SEED, INCOMING]);
  });

  it('deletes the row and every relation touching it, unlinks its todos, and records it all in one event', async () => {
    const stored = await readCommitmentTables();
    const touching = stored.memory_relation.filter(
      (relation) => relation.fromSlug === COMMITMENT || relation.toSlug === COMMITMENT,
    );
    expect(touching).toHaveLength(2);
    const response = await postChanges([{ op: 'commitment.delete', slug: COMMITMENT }]);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      results: [{ op: 'commitment.delete', status: 'deleted' }],
    });
    const after = await readCommitmentTables();
    expect(after.memory_commitment).toStrictEqual([]);
    expect(after.memory_relation.map((relation) => relation.fromSlug)).toStrictEqual([ACME]);
    expect(after.memory_todo).toMatchObject([{ id: 'a1b2c3d4e5', commitmentSlug: null }]);
    const deletions = after.memory_event.filter((event) => event.operation === 'commitment.delete');
    expect(deletions).toMatchObject([
      { objectType: 'commitment', objectId: COMMITMENT, after: null },
    ]);
    const before = deletedCommitmentSchema.parse(deletions[0]?.before);
    expect(before).toMatchObject({
      slug: COMMITMENT,
      action: 'Envoyer le devis',
      body: '# Devis Acme\n',
      todoIds: ['a1b2c3d4e5'],
    });
    expect(before.relations.map((relation) => relation.id).toSorted()).toStrictEqual(
      touching.map((relation) => relation.id).toSorted(),
    );
    expect(await getJson('/api/agent/lint')).toMatchObject({
      issues: expect.not.arrayContaining([
        expect.objectContaining({ message: expect.stringContaining(COMMITMENT) }),
      ]),
    });
  });

  it('deletes once and records one event when two deletions of one commitment land at once', async () => {
    const DELETION = { op: 'commitment.delete', slug: COMMITMENT };
    const responses = await runWithWritesToTableHeld('memory_event', 2, () =>
      Promise.all([postChanges([DELETION]), postChanges([DELETION])]),
    );
    expect(
      responses.map((response) => response.status).toSorted((left, right) => left - right),
    ).toStrictEqual([200, 404]);
    const after = await readCommitmentTables();
    expect(after.memory_commitment).toStrictEqual([]);
    const deletions = after.memory_event.filter((event) => event.operation === 'commitment.delete');
    expect(deletions).toHaveLength(1);
    expect(deletedCommitmentSchema.parse(deletions[0]?.before).relations).toHaveLength(2);
  });

  it('deletes a relation added to the commitment while the deletion waits on it', async () => {
    const [addition, deletion] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('memory_event'),
      async () =>
        await postChanges([{ op: 'relation.add', from: ACME, verb: 'client', to: COMMITMENT }]),
      async () => await postChanges([{ op: 'commitment.delete', slug: COMMITMENT }]),
    );
    expect([addition.status, deletion.status]).toStrictEqual([200, 200]);
    const after = await readCommitmentTables();
    expect(after.memory_commitment).toStrictEqual([]);
    expect(
      after.memory_relation.filter(
        (relation) => relation.fromSlug === COMMITMENT || relation.toSlug === COMMITMENT,
      ),
    ).toStrictEqual([]);
    expect(await getJson('/api/agent/lint')).toMatchObject({
      issues: expect.not.arrayContaining([
        expect.objectContaining({ message: expect.stringContaining(COMMITMENT) }),
      ]),
    });
  });

  it('refuses a relation from the commitment while its deletion is underway', async () => {
    const [deletion, addition] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('memory_event'),
      async () => await postChanges([{ op: 'commitment.delete', slug: COMMITMENT }]),
      async () =>
        await postChanges([{ op: 'relation.add', from: COMMITMENT, verb: 'client', to: ALICE }]),
    );
    expect([deletion.status, addition.status]).toStrictEqual([200, 404]);
    const after = await readCommitmentTables();
    expect(after.memory_commitment).toStrictEqual([]);
    expect(
      after.memory_relation.filter(
        (relation) => relation.fromSlug === COMMITMENT || relation.toSlug === COMMITMENT,
      ),
    ).toStrictEqual([]);
  });

  const LINKED_TODO = {
    op: 'todo.add',
    list: 'personal',
    text: 'Relancer Acme',
    commitmentSlug: COMMITMENT,
    id: 'f0e1d2c3b4',
  };

  it('unlinks a todo added to the commitment while the deletion waits on it', async () => {
    const [addition, deletion] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('memory_event'),
      async () => await postChanges([LINKED_TODO]),
      async () => await postChanges([{ op: 'commitment.delete', slug: COMMITMENT }]),
    );
    expect([addition.status, deletion.status]).toStrictEqual([200, 200]);
    const after = await readCommitmentTables();
    expect(after.memory_commitment).toStrictEqual([]);
    expect(after.memory_todo.filter((todo) => todo.commitmentSlug !== null)).toStrictEqual([]);
    const deletionEvent = after.memory_event.find(
      (event) => event.operation === 'commitment.delete',
    );
    expect(deletedCommitmentSchema.parse(deletionEvent?.before).todoIds.toSorted()).toStrictEqual([
      'a1b2c3d4e5',
      LINKED_TODO.id,
    ]);
  });

  it('refuses a todo linked to the commitment while its deletion is underway', async () => {
    const [deletion, addition] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('memory_event'),
      async () => await postChanges([{ op: 'commitment.delete', slug: COMMITMENT }]),
      async () => await postChanges([LINKED_TODO]),
    );
    expect([deletion.status, addition.status]).toStrictEqual([200, 404]);
    const after = await readCommitmentTables();
    expect(after.memory_commitment).toStrictEqual([]);
    expect(after.memory_todo.map((todo) => todo.id)).toStrictEqual(['a1b2c3d4e5']);
    expect(after.memory_todo.filter((todo) => todo.commitmentSlug !== null)).toStrictEqual([]);
  });

  it('refuses a todo linked to a commitment the memory does not hold, writing nothing', async () => {
    const response = await postChanges([
      { op: 'todo.add', list: 'personal', text: 'Avant le lien', id: 'a0a0a0a0a0' },
      { ...LINKED_TODO, commitmentSlug: 'engagements/inconnu' },
    ]);
    expect(response.status).toBe(404);
    expect(await response.json()).toStrictEqual({
      error: 'engagement inconnu : engagements/inconnu',
    });
    const after = await readCommitmentTables();
    expect(after.memory_todo.map((todo) => todo.id)).toStrictEqual(['a1b2c3d4e5']);
    expect(after.memory_event.filter((event) => event.operation === 'todo.add')).toHaveLength(1);
  });

  it('answers 404 for a commitment the memory does not hold, writing nothing', async () => {
    const response = await postChanges([{ op: 'commitment.delete', slug: 'engagements/inconnu' }]);
    expect(response.status).toBe(404);
    expect(await response.json()).toHaveProperty('error');
    const after = await readCommitmentTables();
    expect(after.memory_commitment).toHaveLength(1);
    expect(after.memory_event.some((event) => event.operation === 'commitment.delete')).toBe(false);
  });
});
