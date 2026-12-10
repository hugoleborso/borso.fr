import { describe, expect, it } from 'vitest';
import { projectStoredFocus } from './focus.core';

describe('projectStoredFocus', () => {
  it('drops the empty reason, horizon and topic of a stored focus item', () => {
    expect(
      projectStoredFocus({
        updatedOn: '2026-10-05',
        items: [
          {
            title: "Préparer l'atelier Acme",
            why: 'la date approche',
            horizon: '2026-10-09',
            topic: 'second-brain/projets/atelier-acme',
          },
          { title: 'Rappeler Alice Martin', why: null, horizon: null, topic: null },
        ],
      }),
    ).toStrictEqual({
      updatedOn: '2026-10-05',
      items: [
        {
          title: "Préparer l'atelier Acme",
          why: 'la date approche',
          horizon: '2026-10-09',
          topic: 'second-brain/projets/atelier-acme',
        },
        { title: 'Rappeler Alice Martin' },
      ],
    });
  });
});
