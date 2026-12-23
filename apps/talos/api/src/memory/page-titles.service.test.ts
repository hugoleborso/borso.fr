import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildTestContext,
  requestJson,
  signIn,
  TEST_SECRETS,
  useTestSecrets,
} from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { writeMemory } from '../../../test/memory-fixture';
import { reportUnhandledError } from '../helpers/observability/error-reporting.adapter';
import { listPageHeads } from './page-titles.repository';

vi.mock('./page-titles.repository', async (importOriginal) => {
  const original = await importOriginal<typeof import('./page-titles.repository')>();
  return { listPageHeads: vi.fn(original.listPageHeads) };
});

vi.mock('../helpers/observability/error-reporting.adapter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../helpers/observability/error-reporting.adapter')>()),
  reportUnhandledError: vi.fn(() => Promise.resolve()),
}));

const PERSON = 'second-brain/personnes/berenice-castelnau';
const MEETING = 'second-brain/reunions/point';
const REVIEW = 'second-brain/projets/revue';
const COMMITMENT = 'engagements/devis';
const PROPOSAL = 'etat/propositions/relance';
const DRAFT = 'etat/brouillons/cafe';
const SOURCE = 'sources/2026/10/02/appel';
const JOURNAL = 'journal/2026-10-05';
const REVIEW_WEEK = 'journal/2026-S40-hebdo';
const ABSENT = 'second-brain/personnes/page-absente';
const PERSON_TITLE = 'Bérénice de Castelnau';
const AGENT = { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` };

const entity = (slug: string, title: string, body: string) => ({
  op: 'entity.upsert',
  slug,
  kind: 'projet',
  title,
  attributes: { type: 'projet' },
  body,
});

const MEMORY = [
  entity(PERSON, 'Berenice', `# ${PERSON_TITLE}\n\n## En bref\n\nResponsable des achats.\n`),
  entity(MEETING, 'Point', `# Point avec [[${PERSON}]]\n\nLe budget.\n`),
  entity(
    REVIEW,
    'Revue',
    `# Revue\n\n${[MEETING, COMMITMENT, PROPOSAL, DRAFT, SOURCE, JOURNAL, ABSENT].map((path) => `[[${path}]]`).join(' ')}\n`,
  ),
  {
    op: 'commitment.upsert',
    slug: COMMITMENT,
    action: 'Envoyer le devis',
    status: 'ouvert',
    attributes: Object.fromEntries([
      ['type', 'engagement'],
      ['statut', 'ouvert'],
      ['sens', 'eux->moi'],
      ['quoi', 'Envoyer le devis'],
      ['qui', `[[${PERSON}]]`],
      ['sources', [`${SOURCE}.md`]],
    ]),
    body: '',
  },
  {
    op: 'proposal.upsert',
    slug: PROPOSAL,
    category: 'action',
    status: 'proposee',
    title: 'Relancer',
    priority: 'haute',
    createdOn: '2026-10-04',
    attributes: {},
    body: `## Pourquoi\nVoir [[${PERSON}]].\n\n## Ce que Talos propose\nÉcrire.\n\n## Décision\n`,
  },
  {
    op: 'draft.upsert',
    slug: DRAFT,
    channel: 'gmail',
    recipients: `[[${PERSON}]]`,
    subject: 'Un café',
    status: 'pret',
    createdOn: '2026-10-04',
    attributes: Object.fromEntries([
      ['type', 'brouillon'],
      ['statut', 'pret'],
      ['destinataire', `[[${PERSON}]]`],
    ]),
    body: 'Bonjour',
  },
  { op: 'source.add', slug: SOURCE, title: 'Appel avec Acme', content: 'notes' },
  {
    op: 'journal.write',
    slug: JOURNAL,
    content: `# Lundi\n\n## Brief envoyé\n\nVoir [[${PERSON}]].\n`,
  },
  { op: 'journal.write', slug: REVIEW_WEEK, content: `# Revue\n\nVu [[${PERSON}]].\n` },
  {
    op: 'todo.add',
    list: 'personal',
    id: 'a1b2c3d4e5',
    text: 'Relire',
    addedOn: '2026-10-04',
    sourceRef: SOURCE,
  },
];

async function readAsOwner<Answer>(path: string, init: object = {}): Promise<Answer> {
  const { app } = buildTestContext();
  const response = await requestJson(app, path, { cookie: await signIn(), ...init });
  expect(response.status).toBe(200);
  const answer: Answer = await response.json();
  return answer;
}

async function readWideEvent(path: string, init: object = {}): Promise<Record<string, unknown>> {
  const { app } = buildTestContext();
  const cookie = await signIn();
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  await requestJson(app, path, { cookie, ...init });
  const event: Record<string, unknown> = JSON.parse(String(write.mock.calls[0]?.[0]));
  write.mockRestore();
  return event;
}

const LINK = `Voir [[${PERSON}]]`;
const NAMED_PERSON = { pageTitles: { [PERSON]: PERSON_TITLE } };

beforeEach(async () => {
  await truncateAllTables();
  await writeMemory(MEMORY, 'titles');
});

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-back-e2e
describe('the titles sent beside the paths', () => {
  it('names every kind of page a page links to, and leaves out one that does not exist', async () => {
    const page = await readAsOwner<{ pageTitles: unknown }>(`/api/pages/${REVIEW}`);
    expect(page.pageTitles).toStrictEqual({
      [REVIEW]: 'Revue',
      [MEETING]: `Point avec [[${PERSON}]]`,
      [PERSON]: PERSON_TITLE,
      [COMMITMENT]: 'Envoyer le devis',
      [PROPOSAL]: 'Relancer',
      [DRAFT]: 'Un café',
      [SOURCE]: 'Appel avec Acme',
      [JOURNAL]: 'Lundi',
    });
  });

  it('gives a page the title its links carry, and names its sources', async () => {
    expect(await readAsOwner(`/api/pages/${COMMITMENT}`)).toMatchObject({
      title: 'Envoyer le devis',
      pageTitles: { [SOURCE]: 'Appel avec Acme', [PERSON]: PERSON_TITLE },
    });
  });

  it('stops naming a removed draft', async () => {
    await writeMemory([{ op: 'draft.delete', slug: DRAFT }], 'removal');
    const page = await readAsOwner<{ pageTitles: object }>(`/api/pages/${REVIEW}`);
    expect(page.pageTitles).not.toHaveProperty([DRAFT]);
  });

  it('come with the search, whose title is the one of the page', async () => {
    const hits = await readAsOwner<{ path: string }[]>('/api/search?q=achats');
    expect(hits).toStrictEqual([
      {
        path: PERSON,
        title: PERSON_TITLE,
        excerpt: `# ${PERSON_TITLE}\n## En bref\nResponsable des achats.`,
        ...NAMED_PERSON,
      },
    ]);
    const [meeting] = await readAsOwner<unknown[]>('/api/search?q=budget');
    expect(meeting).toMatchObject({
      path: MEETING,
      pageTitles: { [PERSON]: PERSON_TITLE },
    });
  });

  it('come with the commitments, the proposals and their decisions, and the past texts', async () => {
    expect(await readAsOwner('/api/commitments')).toMatchObject({
      items: [{ path: COMMITMENT, counterpart: PERSON, ...NAMED_PERSON }],
    });
    expect(await readAsOwner('/api/proposals')).toMatchObject([NAMED_PERSON]);
    const decision = '/api/proposals/relance/decision';
    const refusal = { method: 'POST', body: { decision: 'refusee' } };
    expect(await readAsOwner(decision, refusal)).toMatchObject(NAMED_PERSON);
    expect(await readAsOwner(decision, { method: 'DELETE' })).toMatchObject(NAMED_PERSON);
    expect(await readAsOwner('/api/history/briefs/2026-10-05')).toMatchObject(NAMED_PERSON);
    expect(await readAsOwner('/api/history/reviews/2026-S40')).toMatchObject(NAMED_PERSON);
  });

  it('come with a todo and stay after it is changed', async () => {
    const named = { pageTitles: { [SOURCE]: 'Appel avec Acme' } };
    expect(await readAsOwner('/api/todos')).toMatchObject({ items: [named] });
    const change = { method: 'PATCH', body: { done: true } };
    expect(await readAsOwner('/api/todos/a1b2c3d4e5', change)).toMatchObject(named);
  });

  it('name the recipients of a draft and stay after it is sent', async () => {
    const named = {
      recipients: [{ name: PERSON_TITLE, page: PERSON }],
      ...NAMED_PERSON,
    };
    expect(await readAsOwner('/api/drafts')).toMatchObject({ items: [named] });
    const change = { method: 'PATCH', body: { status: 'envoye' } };
    expect(await readAsOwner('/api/drafts/cafe', change)).toMatchObject(named);
  });

  it('give the graph the same name', async () => {
    const graph = await readAsOwner<{ nodes: { id: string; title: string }[] }>('/api/graph');
    expect(graph.nodes.find((node) => node.id === PERSON)?.title).toBe(PERSON_TITLE);
  });

  it('name the pages linked from a title, a subject, a draft or the text of a todo', async () => {
    await writeMemory(
      [
        {
          op: 'proposal.upsert',
          slug: 'etat/propositions/titre',
          category: 'action',
          status: 'proposee',
          title: LINK,
          priority: 'haute',
          createdOn: '2026-10-05',
          attributes: {},
          body: '## Pourquoi\nRien.\n',
        },
        {
          op: 'draft.upsert',
          slug: 'etat/brouillons/sujet',
          channel: 'gmail',
          recipients: 'Bruno',
          status: 'pret',
          createdOn: '2026-10-05',
          attributes: Object.fromEntries([
            ['type', 'brouillon'],
            ['statut', 'pret'],
            ['destinataire', 'Bruno'],
          ]),
          body: LINK,
        },
        { op: 'todo.add', list: 'work', text: LINK },
      ],
      'linked-texts',
    );
    expect(await readAsOwner('/api/proposals')).toMatchObject([NAMED_PERSON, NAMED_PERSON]);
    expect(await readAsOwner('/api/drafts')).toMatchObject({
      items: [{ body: LINK, ...NAMED_PERSON }, NAMED_PERSON],
    });
    expect(await readAsOwner('/api/work-todos')).toMatchObject({
      items: [{ text: LINK, ...NAMED_PERSON }],
    });
  });

  it.each([
    [
      '/api/topics',
      'sujets',
      {
        sujets: [
          Object.fromEntries([
            ['page', 'a'],
            ['titre', 'Devis'],
            ['raison', LINK],
          ]),
        ],
      },
    ],
    ['/api/focus/candidates', 'focus_candidats', { candidats: [{ title: LINK }] }],
    [
      '/api/recurring-tasks',
      'recurring',
      {
        taches: [
          Object.fromEntries([
            ['id', 'a'],
            ['titre', 'A'],
            ['cadence', 'x'],
            ['routine', 'x'],
            ['quoi', LINK],
            ['prochain', '2026-10-05'],
            ['due', true],
          ]),
        ],
      },
    ],
  ])('come with the state %s serves', async (path, key, value) => {
    await writeMemory([{ op: 'state.set', key, value: { genere: '2026-10-05', ...value } }], key);
    expect(await readAsOwner(path)).toMatchObject(NAMED_PERSON);
  });

  it('come with the focus, and with the one just saved', async () => {
    const focus = { method: 'PUT', body: { items: [{ title: LINK }] } };
    expect(await readAsOwner('/api/focus', focus)).toMatchObject(NAMED_PERSON);
    expect(await readAsOwner('/api/focus')).toMatchObject(NAMED_PERSON);
  });

  it('count as found each title read, those named inside a title included', async () => {
    await writeMemory([entity('second-brain/projets/lien', 'L', `# L\n\n[[${MEETING}]]\n`)], 'l');
    expect(await readWideEvent('/api/pages/second-brain/projets/lien')).toMatchObject({
      'memory.titles_asked': 3,
      'memory.titles_found': 3,
    });
  });

  it('cost one query, whether a page has one link or two hundred', async () => {
    const people = Array.from(
      { length: 200 },
      (_, index) => `second-brain/personnes/p-${String(index)}`,
    );
    await writeMemory(
      [
        ...people.map((slug) => entity(slug, slug, `# Nom ${slug}\n`)),
        entity('second-brain/projets/un', 'Un', `# Un\n\n[[${PERSON}]]\n`),
        entity('second-brain/projets/cent', 'Cent', people.map((slug) => `[[${slug}]]`).join('\n')),
      ],
      'many',
    );
    const single = await readWideEvent('/api/pages/second-brain/projets/un');
    const many = await readWideEvent('/api/pages/second-brain/projets/cent');
    expect(single).toMatchObject({ 'memory.titles_asked': 2, 'memory.titles_found': 2 });
    expect(many).toMatchObject({ 'memory.titles_asked': 201, 'memory.titles_found': 201 });
    expect(many['database.calls']).toBe(single['database.calls']);
  });

  it('stay out of what an agent reads', async () => {
    const page = await readAsOwner<object>(`/api/agent/page?slug=${REVIEW}`, { headers: AGENT });
    expect(page).not.toHaveProperty('pageTitles');
    expect(await readAsOwner('/api/agent/search?q=achats', { headers: AGENT })).toStrictEqual({
      items: [
        {
          slug: PERSON,
          type: 'entity',
          title: 'Berenice',
          excerpt: `# ${PERSON_TITLE} ## En bref Responsable des achats.`,
          matchedIn: 'body',
        },
      ],
    });
  });
});

describe('a title read that fails', () => {
  beforeEach(() => {
    vi.mocked(reportUnhandledError).mockClear();
    vi.mocked(listPageHeads).mockRejectedValue(new Error('connection lost'));
  });

  afterEach(async () => {
    const original = await vi.importActual<typeof import('./page-titles.repository')>(
      './page-titles.repository',
    );
    vi.mocked(listPageHeads).mockReset().mockImplementation(original.listPageHeads);
  });

  it.each([
    ['GET', '/api/todos', undefined],
    ['GET', '/api/proposals', undefined],
    ['GET', '/api/commitments', undefined],
    ['GET', '/api/drafts', undefined],
    ['GET', '/api/search?q=achats', undefined],
    ['GET', '/api/history/briefs/2026-10-05', undefined],
    ['GET', '/api/history/reviews/2026-S40', undefined],
    ['GET', `/api/pages/${REVIEW}`, undefined],
    ['PATCH', '/api/todos/a1b2c3d4e5', { done: true }],
    ['PATCH', '/api/drafts/cafe', { status: 'envoye' }],
    ['PUT', '/api/focus', { items: [{ title: LINK }] }],
  ])('leaves %s %s answered without titles, and the event says so', async (method, path, body) => {
    const init = { method, ...(body === undefined ? {} : { body }) };
    const event = await readWideEvent(path, init);
    expect(event).toMatchObject({
      'http.response.status_code': 200,
      'memory.is_titles_read_failed': true,
    });
    expect(event).not.toHaveProperty(['memory.titles_found']);
    expect(reportUnhandledError).toHaveBeenCalledWith(new Error('connection lost'));
  });

  it('names a recipient by the end of its path and a page by its own title', async () => {
    expect(await readAsOwner('/api/drafts')).toMatchObject({
      items: [{ recipients: [{ name: 'berenice-castelnau', page: PERSON }] }],
    });
    expect(await readAsOwner(`/api/pages/${MEETING}`)).toMatchObject({
      title: `Point avec [[${PERSON}]]`,
    });
  });

  it('fires the run of an accepted proposal before it reads any title', async () => {
    const fetcher = vi.fn(
      async () =>
        await Promise.resolve(
          Response.json({ claude_code_session_url: 'https://claude.ai/code/session_01Exemple' }),
        ),
    );
    vi.stubGlobal('fetch', fetcher);
    vi.mocked(listPageHeads).mockClear();
    const { app } = buildTestContext();
    useTestSecrets({
      'fire-url': 'https://api.anthropic.com/v1/routines/r1/fire',
      'fire-token': 'jeton',
      'secret-phrase': 'phrase',
    });
    const answer = await requestJson(app, '/api/proposals/relance/decision', {
      method: 'POST',
      body: { decision: 'acceptee' },
      cookie: await signIn(),
    });
    vi.unstubAllGlobals();
    expect(answer.status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(listPageHeads).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledBefore(vi.mocked(listPageHeads));
  });
});
