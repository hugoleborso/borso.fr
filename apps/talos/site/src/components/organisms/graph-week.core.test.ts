import { describe, expect, it } from 'vitest';
import { projectWeekChanges } from './graph-week.core';

const TODAY = '2026-12-08';

// @FollowsBlueprint test-pure-unit
describe('projectWeekChanges', () => {
  it('lists the pages and links created in the last seven days, today included, newest first', () => {
    const changes = projectWeekChanges(
      {
        nodes: [
          { id: 'atlas', title: 'Projet Atlas', type: 'projet', createdOn: '2026-12-02' },
          { id: 'alice', title: 'Alice Martin', type: 'personne', createdOn: TODAY },
          { id: 'ancien', title: 'Ancien', type: 'projet', createdOn: '2026-12-01' },
          { id: 'futur', title: 'Futur', type: 'projet', createdOn: '2026-12-09' },
          { id: 'importe', title: 'Importé', type: 'projet' },
        ],
        edges: [
          { source: 'alice', target: 'atlas', relation: 'travaille_sur', createdOn: '2026-12-05' },
          { source: 'alice', target: 'acme', relation: 'travaille_chez', createdOn: TODAY },
          { source: 'x', target: 'atlas', relation: 'comprend', createdOn: '2026-11-30' },
          { source: 'x', target: 'alice', relation: 'ami_de' },
          { source: 'inconnue', target: 'alice', relation: 'ami_de', createdOn: '2026-12-03' },
        ],
      },
      TODAY,
    );
    expect(changes.pages.map((page) => [page.day, page.node.id])).toEqual([
      [TODAY, 'alice'],
      ['2026-12-02', 'atlas'],
    ]);
    expect(changes.links.map((link) => [link.day, link.sourceTitle, link.targetTitle])).toEqual([
      [TODAY, 'Alice Martin', 'acme'],
      ['2026-12-05', 'Alice Martin', 'Projet Atlas'],
      ['2026-12-03', 'inconnue', 'Alice Martin'],
    ]);
  });
});
