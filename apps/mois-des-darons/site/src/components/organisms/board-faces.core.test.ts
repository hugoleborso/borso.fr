import { describe, expect, it } from 'vitest';
import { buildBoard, buildBoardContent } from '../../../../test/board-content-utils';
import {
  canCompose,
  findOpenedBoard,
  getVersionAddressName,
  selectVersionLabelKey,
} from './board-faces.core';

const PUBLISHED = buildBoardContent({ name: 'Publié' });
const WAITING = { versionId: 'v1', content: buildBoardContent({ name: 'Proposé' }) };
const DRAFT = buildBoardContent({ name: 'Brouillon' });

const AS_AUTHOR = buildBoard({ id: 'b', published: PUBLISHED, waiting: WAITING, draft: DRAFT });
const AS_ADMIN = buildBoard({ id: 'b', published: PUBLISHED, waiting: WAITING });
const AS_MEMBER = buildBoard({ id: 'b', published: PUBLISHED });

// @FollowsBlueprint test-pure-unit
describe('findOpenedBoard', () => {
  it.each([
    ['its author', AS_AUTHOR, ['published', 'waiting', 'draft']],
    ['an admin', AS_ADMIN, ['published', 'waiting']],
    ['a member', AS_MEMBER, ['published']],
  ])('gives %s the versions they may see', (_reader, board, versions) => {
    expect(findOpenedBoard([board], 'b', null)?.versions).toEqual(versions);
  });

  it('opens the version its row showed in the list', () => {
    const refused = buildBoard({
      id: 'b',
      published: PUBLISHED,
      draft: DRAFT,
      isLastVersionRefused: true,
    });
    const openedVersions = [
      AS_AUTHOR,
      AS_MEMBER,
      refused,
      buildBoard({ id: 'b', draft: DRAFT }),
    ].map((board) => findOpenedBoard([board], 'b', null)?.version);
    expect(openedVersions).toEqual(['waiting', 'published', 'draft', 'draft']);
  });

  it('opens the version the address names, with its content', () => {
    expect(findOpenedBoard([AS_AUTHOR], 'b', 'publie')).toEqual({
      id: 'b',
      authorPseudo: 'Pantoufle',
      version: 'published',
      content: PUBLISHED,
      versions: ['published', 'waiting', 'draft'],
      published: PUBLISHED,
      waiting: WAITING,
    });
    expect(findOpenedBoard([AS_AUTHOR], 'b', 'attente')?.content).toEqual(WAITING.content);
    expect(findOpenedBoard([AS_AUTHOR], 'b', 'brouillon')?.content).toEqual(DRAFT);
  });

  it('ignores an address that names a version the reader may not see', () => {
    expect(findOpenedBoard([AS_MEMBER], 'b', 'brouillon')?.version).toBe('published');
    expect(findOpenedBoard([AS_MEMBER], 'b', 'inconnue')?.version).toBe('published');
  });

  it('finds no board that is unknown or has nothing to show', () => {
    expect(findOpenedBoard([AS_MEMBER], 'other', null)).toBeNull();
    expect(findOpenedBoard([AS_MEMBER], null, null)).toBeNull();
    expect(findOpenedBoard([buildBoard({ id: 'b' })], 'b', null)).toBeNull();
  });
});

describe('the words of a version', () => {
  it.each([
    ['published', 'publie'],
    ['waiting', 'attente'],
    ['draft', 'brouillon'],
  ] as const)('names "%s" in the address and on the switch', (version, addressName) => {
    expect(getVersionAddressName(version)).toBe(addressName);
    expect(selectVersionLabelKey(version)).toBe(`boards.version.${version}`);
  });
});

describe('canCompose', () => {
  it('opens the draft of a board until the month is over', () => {
    const draft = findOpenedBoard([AS_AUTHOR], 'b', 'brouillon')!;
    const waiting = findOpenedBoard([AS_AUTHOR], 'b', 'attente')!;
    expect([canCompose(draft, 'before'), canCompose(draft, 'running')]).toEqual([true, true]);
    expect([canCompose(draft, 'over'), canCompose(waiting, 'running')]).toEqual([false, false]);
  });
});
