import { describe, expect, it } from 'vitest';
import {
  nameBirthdays,
  nameCommitments,
  nameDayPlan,
  nameDrafts,
  nameFocus,
  nameGraph,
  nameLatePages,
  nameProposals,
  nameRecurringTasks,
  nameReview,
  nameReviews,
  nameTodos,
  nameTopics,
  nameWeekLoad,
} from './named-texts.core';

const pageTitles = { 'p/berenice': 'Bérénice Castelnau' };
const STORED = '*Voir* [[p/berenice]]';
const TITLE = 'Voir Bérénice Castelnau';
const TEXT = '*Voir* Bérénice Castelnau';

// @FollowsBlueprint test-pure-unit
describe('the texts a screen draws', () => {
  it('name the pages of a commitment, and leave out what it does not hold', () => {
    const full = { path: 'c', title: STORED, action: STORED, counterpartName: STORED, pageTitles };
    expect(nameCommitments({ items: [full, { title: 'Payer' }] })).toStrictEqual({
      items: [
        { path: 'c', title: TITLE, action: TITLE, counterpartName: TITLE, pageTitles },
        { title: 'Payer' },
      ],
    });
  });

  it('name the pages of a todo and keep its stored text for the edit', () => {
    const ready = { link: 'https://a', recap: STORED };
    expect(
      nameTodos({
        items: [
          { text: STORED, ready, pageTitles },
          { text: 'Lire', ready: { link: 'https://a', recap: null } },
          { text: 'Dormir' },
        ],
      }),
    ).toStrictEqual({
      items: [
        { text: TEXT, storedText: STORED, ready: { link: 'https://a', recap: TEXT }, pageTitles },
        { text: 'Lire', storedText: 'Lire', ready: { link: 'https://a', recap: null } },
        { text: 'Dormir', storedText: 'Dormir' },
      ],
    });
  });

  it('name the pages of a draft in its subject, its recipients and its body', () => {
    const recipients = [{ name: STORED, page: 'p/berenice' }];
    expect(
      nameDrafts({
        items: [
          { subject: STORED, recipients, body: STORED, pageTitles },
          { recipients: [], body: '' },
        ],
      }),
    ).toStrictEqual({
      items: [
        {
          subject: TEXT,
          recipients: [{ name: TITLE, page: 'p/berenice' }],
          body: TEXT,
          pageTitles,
        },
        { recipients: [], body: '' },
      ],
    });
  });

  it('rebuild the name of a recipient that came as the end of its path, and keep a written one', () => {
    const page = 'second-brain/personnes/berenice-castelnau';
    const recipients = [
      { name: 'berenice-castelnau', page },
      { name: 'Bérénice', page },
      { name: 'alice' },
    ];
    const named = nameDrafts({ items: [{ recipients, body: '' }] });
    expect(named.items[0]?.recipients.map(({ name }) => name)).toStrictEqual([
      'Berenice Castelnau',
      'Bérénice',
      'alice',
    ]);
  });

  it('keep the title of a recipient page that reads as the end of its path', () => {
    const page = 'second-brain/organisations/iliad';
    const recipients = [{ name: 'iliad', page }];
    const named = nameDrafts({
      items: [{ recipients, body: '', pageTitles: { [page]: 'iliad' } }],
    });
    expect(named.items[0]?.recipients).toStrictEqual(recipients);
  });

  it('name the pages of a proposal, and leave its reason and its options as stored', () => {
    const stored = { why: STORED, options: [STORED], pageTitles };
    expect(
      nameProposals([{ ...stored, title: STORED, draft: STORED, decisions: [STORED] }]),
    ).toStrictEqual([{ ...stored, title: TITLE, draft: TEXT, decisions: [TEXT] }]);
  });

  it('name the pages of every titled list by the titles sent beside it', () => {
    const stored = { title: STORED, why: STORED, reason: null, what: STORED };
    const named = { title: TITLE, why: TITLE, reason: null, what: TITLE };
    const beside = { generatedAt: null, pageTitles };
    expect(nameFocus({ ...beside, items: [stored] })).toStrictEqual({ ...beside, items: [named] });
    expect(
      nameTopics({ ...beside, topics: [{ page: 't', title: 'T', reason: STORED }] }),
    ).toStrictEqual({ ...beside, topics: [{ page: 't', title: 'T', reason: TITLE }] });
    expect(nameRecurringTasks({ ...beside, tasks: [stored] })).toStrictEqual({
      ...beside,
      tasks: [named],
    });
    expect(nameBirthdays({ ...beside, birthdays: [stored] })).toStrictEqual({
      ...beside,
      birthdays: [named],
    });
    expect(nameLatePages({ ...beside, pages: [stored] })).toStrictEqual({
      ...beside,
      pages: [named],
    });
    expect(nameReviews({ ...beside, reviews: [stored] })).toStrictEqual({
      ...beside,
      reviews: [named],
    });
    expect(nameReview({ title: STORED, markdown: STORED, pageTitles })).toStrictEqual({
      title: TITLE,
      markdown: STORED,
      pageTitles,
    });
  });

  it('name the pages of the day plan and of the week, or stay empty', () => {
    expect(
      nameDayPlan({ plan: { date: 'd', meetings: [{ title: STORED }] }, pageTitles }),
    ).toStrictEqual({ plan: { date: 'd', meetings: [{ title: TITLE }] }, pageTitles });
    expect(nameDayPlan({ plan: null })).toStrictEqual({ plan: null });
    const day = { date: 'd', evening: STORED, sport: null };
    expect(
      nameWeekLoad({
        week: { score: 1, advice: STORED, days: [day, { ...day, evening: null, sport: STORED }] },
        pageTitles,
      }),
    ).toStrictEqual({
      week: {
        score: 1,
        advice: TITLE,
        days: [
          { ...day, evening: TITLE },
          { ...day, evening: null, sport: TITLE },
        ],
      },
      pageTitles,
    });
    expect(nameWeekLoad({ week: null })).toStrictEqual({ week: null });
  });

  it('name a page of the graph by the titles of the graph itself', () => {
    const nodes = [
      { id: 'p/berenice', title: 'Bérénice Castelnau' },
      { id: 'r/point', title: STORED },
    ];
    expect(nameGraph({ nodes, edges: [] })).toStrictEqual({
      nodes: [nodes[0], { id: 'r/point', title: TITLE }],
      edges: [],
    });
  });
});
