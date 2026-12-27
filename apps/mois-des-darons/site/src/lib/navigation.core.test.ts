import { describe, expect, it } from 'vitest';
import {
  findScreenBelow,
  composePlaceAddress,
  isConsentQuery,
  isOpenedMissing,
  openScreen,
  parsePlace,
  selectRailScreen,
  selectRailScreens,
  selectScreenTitleKey,
} from './navigation.core';

// @FollowsBlueprint test-pure-unit
describe('parsePlace', () => {
  it.each([
    ['classement', 'standings'],
    ['taches', 'tasks'],
    ['cest-fait', 'declare'],
    ['fil', 'feed'],
    ['moi', 'me'],
    ['assistant', 'assistant'],
    ['tableaux', 'boards'],
  ])('opens ?ecran=%s on the screen %s', (addressName, screen) => {
    expect(parsePlace(`?ecran=${addressName}`)).toEqual({
      screen,
      view: null,
      taskId: null,
      successId: null,
      boardId: null,
      boardVersion: null,
      componentId: null,
    });
  });

  it('reads the view, the task and the success an address names', () => {
    expect(parsePlace('?ecran=taches&vue=au-vote&tache=t1&succes=s1')).toMatchObject({
      screen: 'tasks',
      view: 'au-vote',
      taskId: 't1',
      successId: 's1',
    });
  });

  it('reads the board, its version and the component an address names', () => {
    const address = '?ecran=tableaux&tableau=b1&version=attente&composant=c1';
    expect(parsePlace(address)).toEqual({
      ...openScreen('boards'),
      boardId: 'b1',
      boardVersion: 'attente',
      componentId: 'c1',
    });
  });

  it('falls back to the ranking for an address that names no known screen', () => {
    for (const search of ['', '?ecran=garage', '?ecran=toString']) {
      expect(parsePlace(search).screen).toBe('standings');
    }
  });
});

describe('isConsentQuery', () => {
  it('recognises the signed request an assistant opens the page with', () => {
    expect(isConsentQuery('?client_id=c1&scope=openid&sig=abc')).toBe(true);
  });

  it.each(['', '?client_id=c1', '?sig=abc', '?ecran=moi'])(
    'takes %j for a plain page',
    (search) => {
      expect(isConsentQuery(search)).toBe(false);
    },
  );
});

describe('composePlaceAddress', () => {
  it('names the screen alone when nothing in it is open', () => {
    expect(composePlaceAddress(openScreen('declare'))).toBe('/?ecran=cest-fait');
  });

  it('writes an address that reads back as the same place', () => {
    const place = { ...openScreen('tasks'), view: 'au-vote', taskId: 'a&b', successId: 's1' };
    const address = composePlaceAddress(place);
    expect(address).toBe('/?ecran=taches&vue=au-vote&tache=a%26b&succes=s1');
    expect(parsePlace(address.slice(1))).toEqual(place);
  });

  it('writes the component opened on one version of a board', () => {
    const place = {
      ...openScreen('boards'),
      boardId: 'b1',
      boardVersion: 'publie',
      componentId: 'c1',
    };
    expect(composePlaceAddress(place)).toBe(
      '/?ecran=tableaux&tableau=b1&version=publie&composant=c1',
    );
  });
});

describe('selectScreenTitleKey', () => {
  it.each([
    ['standings', 'screen.standings'],
    ['tasks', 'screen.tasks'],
    ['declare', 'screen.declare'],
    ['feed', 'screen.feed'],
    ['me', 'screen.me'],
    ['assistant', 'screen.assistant'],
    ['boards', 'screen.boards'],
  ] as const)('titles %s with %s during the month', (screen, key) => {
    expect(selectScreenTitleKey(screen, 'running')).toBe(key);
  });

  it('turns the ranking alone into the honours board once the month is over', () => {
    expect(selectScreenTitleKey('standings', 'over')).toBe('screen.honours-board');
    expect(selectScreenTitleKey('tasks', 'over')).toBe('screen.tasks');
  });
});

describe('selectRailScreens', () => {
  it.each(['before', 'running'] as const)(
    'puts the declaration in the middle of the four places in the phase %s',
    (phase) => {
      expect(selectRailScreens(phase)).toEqual(['standings', 'tasks', 'declare', 'feed', 'me']);
    },
  );

  it('takes the declaration away once the month is over', () => {
    expect(selectRailScreens('over')).toEqual(['standings', 'tasks', 'feed', 'me']);
  });
});

describe('selectRailScreen', () => {
  it('keeps « Moi » lit on the assistant screen, which opens from it', () => {
    expect(selectRailScreen('assistant')).toBe('me');
    expect(selectRailScreen('feed')).toBe('feed');
  });

  it('keeps the ranking lit on the boards, which open from it', () => {
    expect(selectRailScreen('boards')).toBe('standings');
  });
});

describe('findScreenBelow', () => {
  it('names the screen a tap opened something over, and none for any other entry', () => {
    expect(findScreenBelow({ above: 'boards' })).toBe('boards');
    expect([null, undefined, 'x', {}, { above: 'x' }].map(findScreenBelow)).toEqual(
      Array.from({ length: 5 }, () => null),
    );
  });
});

describe('isOpenedMissing', () => {
  it.each([
    ['tasks', 'taskId'],
    ['boards', 'boardId'],
  ] as const)(
    'knows what was opened in the list of %s that the list no longer holds',
    (list, field) => {
      const place = { ...openScreen(list), [field]: 'gone' };
      expect(isOpenedMissing(place, list, ['kept'])).toBe(true);
      expect(isOpenedMissing(place, list, ['kept', 'gone'])).toBe(false);
    },
  );

  it('leaves alone a list with nothing opened, and a task picked on another screen', () => {
    expect(isOpenedMissing(openScreen('tasks'), 'tasks', [])).toBe(false);
    expect(isOpenedMissing({ ...openScreen('declare'), taskId: 'gone' }, 'tasks', [])).toBe(false);
  });
});
