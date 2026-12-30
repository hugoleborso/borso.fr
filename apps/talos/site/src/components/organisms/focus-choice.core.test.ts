import { describe, expect, it } from 'vitest';
import {
  addOwnCandidate,
  buildChoiceList,
  buildFocusItems,
  describeFocusForm,
  editHorizon,
  type FocusChoices,
  NO_FOCUS_CHOICES,
  readHorizon,
  readOwnTitle,
  selectKeptCandidates,
  selectRank,
  selectReadsPhase,
  selectWeekStart,
  toggleCandidate,
} from './focus-choice.core';

const ATLAS = {
  title: 'Livrer la revue Atlas',
  why: 'La revue de jeudi décide du budget.',
  horizon: '2026-12-10',
  topic: 'second-brain/projets/revue-atlas',
};
const SPORT = { title: 'Reprendre le sport', why: null, horizon: null, topic: null };
const ACME = { title: 'Relancer Acme', why: 'Sans nouvelles.', horizon: '2026-12-12', topic: null };

// @FollowsBlueprint test-pure-unit
describe('buildChoiceList', () => {
  it('lists the current focus first, then the candidates, then the own titles, each once', () => {
    expect(
      buildChoiceList({
        currentItems: [{ title: 'relancer acme ', horizon: '2026-12-20' }],
        candidates: [ATLAS, ACME],
        ownItems: [SPORT, { ...ATLAS, why: null }],
      }),
    ).toEqual([
      { title: 'relancer acme ', why: null, horizon: '2026-12-20', topic: null },
      ATLAS,
      SPORT,
    ]);
  });

  it('lists once a candidate that differs from the current focus by its accents only', () => {
    const summer = { title: 'preparer l’ete', why: null, horizon: null, topic: null };
    expect(
      buildChoiceList({
        currentItems: [{ title: 'Préparer l’été' }],
        candidates: [summer],
        ownItems: [],
      }),
    ).toEqual([{ title: 'Préparer l’été', why: null, horizon: null, topic: null }]);
  });
});

function keep(
  list: readonly (typeof ATLAS | typeof SPORT | typeof ACME)[],
  titles: readonly string[],
): FocusChoices {
  return titles.reduce(
    (choices, title) => toggleCandidate(choices, selectKeptCandidates(list, [], choices), title),
    NO_FOCUS_CHOICES,
  );
}

describe('selectKeptCandidates and toggleCandidate', () => {
  it('keeps the current focus in its order until Hugo releases an item', () => {
    const list = [ATLAS, SPORT, ACME];
    const current = [{ title: 'Relancer Acme' }, { title: 'livrer la revue atlas' }];
    expect(selectKeptCandidates(list, current, NO_FOCUS_CHOICES)).toEqual([ACME, ATLAS]);
    const released = toggleCandidate(NO_FOCUS_CHOICES, [ACME, ATLAS], 'Relancer Acme');
    expect(selectKeptCandidates(list, current, released)).toEqual([ATLAS]);
    const keptAgain = toggleCandidate(released, [ATLAS], 'Relancer Acme');
    expect(keptAgain).toEqual({ picks: ['relancer acme'], released: ['relancer acme'] });
    expect(selectKeptCandidates(list, current, keptAgain)).toEqual([ATLAS, ACME]);
    expect(toggleCandidate(keptAgain, [ATLAS, ACME], 'Relancer Acme')).toEqual({
      picks: [],
      released: ['relancer acme'],
    });
  });

  it('ranks a current focus item first even when Hugo picked the same title before the focus loaded', () => {
    const list = [ACME, SPORT, ATLAS];
    const picked = { picks: ['reprendre le sport', 'livrer la revue atlas'], released: [] };
    expect(selectKeptCandidates(list, [{ title: 'Livrer la revue Atlas' }], picked)).toEqual([
      ATLAS,
      SPORT,
    ]);
  });

  it('records a released title once, whatever else Hugo released', () => {
    const released = {
      picks: ['relancer acme'],
      released: ['reprendre le sport', 'relancer acme'],
    };
    expect(toggleCandidate(released, [ACME], 'Relancer Acme')).toEqual({
      picks: [],
      released: ['reprendre le sport', 'relancer acme'],
    });
  });

  it('keeps candidates in tap order and releases one so the next ranks move up', () => {
    const list = [ATLAS, SPORT, ACME];
    const three = keep(list, ['Relancer Acme', 'Livrer la revue Atlas', 'Reprendre le sport']);
    expect(selectKeptCandidates(list, [], three)).toEqual([ACME, ATLAS, SPORT]);
    const two = toggleCandidate(three, [ACME, ATLAS, SPORT], 'relancer acme');
    expect(selectKeptCandidates(list, [], two)).toEqual([ATLAS, SPORT]);
  });

  it('ranks the current focus first when it arrives late, then Hugo’s picks, without dropping them', () => {
    const list = [ATLAS, SPORT, ACME];
    const picked = keep(list, ['Reprendre le sport', 'Relancer Acme']);
    expect(
      selectKeptCandidates(
        list,
        [{ title: 'Relancer Acme' }, { title: 'Livrer la revue Atlas' }],
        picked,
      ),
    ).toEqual([ACME, ATLAS, SPORT]);
  });

  it('skips a picked title the list no longer holds', () => {
    const picked = keep([ATLAS, SPORT], ['Reprendre le sport', 'Livrer la revue Atlas']);
    expect(selectKeptCandidates([ATLAS], [], picked)).toEqual([ATLAS]);
  });

  it('keeps eight at most', () => {
    const nine = Array.from({ length: 9 }, (_unused, index) => ({
      ...SPORT,
      title: `Sujet ${String(index)}`,
    }));
    const eightTitles = nine.slice(0, 8).map((candidate) => candidate.title);
    const eight = keep(nine, eightTitles);
    const kept = selectKeptCandidates(nine, [], eight);
    expect(kept).toHaveLength(8);
    expect(toggleCandidate(eight, kept, 'Sujet 8')).toBe(eight);
    expect(selectKeptCandidates(nine, [{ title: 'Sujet 8' }], eight)).toEqual([
      nine[8],
      ...nine.slice(0, 7),
    ]);
  });
});

describe('selectRank', () => {
  it('numbers a kept candidate from one in rank order, whatever its case, and a free one not at all', () => {
    expect(selectRank([ACME, ATLAS], 'Relancer Acme')).toBe(1);
    expect(selectRank([ACME, ATLAS], 'livrer la revue atlas')).toBe(2);
    expect(selectRank([ACME, ATLAS], 'Reprendre le sport')).toBeNull();
  });
});

describe('describeFocusForm', () => {
  const FACTS = {
    list: [ATLAS],
    kept: [ATLAS],
    isReadMissing: false,
    isCurrentFocusUnknown: false,
    isSending: false,
  };

  it('needs one kept candidate, however many, and warns past the recommended number', () => {
    expect(describeFocusForm({ ...FACTS, kept: [] }).canValidate).toBe(false);
    expect(describeFocusForm(FACTS)).toMatchObject({ canValidate: true, isOverloaded: false });
    expect(describeFocusForm({ ...FACTS, kept: [ATLAS, SPORT, ACME, ATLAS] })).toMatchObject({
      canValidate: true,
      isOverloaded: true,
    });
  });

  it('never replaces a focus it could not read, nor sends twice', () => {
    expect(describeFocusForm({ ...FACTS, isCurrentFocusUnknown: true }).canValidate).toBe(false);
    expect(describeFocusForm({ ...FACTS, isSending: true }).canValidate).toBe(false);
  });

  it('says there is no candidate only once every list was read', () => {
    expect(describeFocusForm({ ...FACTS, list: [] }).isEmptyNoteShown).toBe(true);
    expect(describeFocusForm({ ...FACTS, list: [], isReadMissing: true }).isEmptyNoteShown).toBe(
      false,
    );
    expect(describeFocusForm(FACTS).isEmptyNoteShown).toBe(false);
  });
});

describe('readOwnTitle', () => {
  it('trims a valid title, and refuses an empty one, a duplicate or a forbidden character', () => {
    expect(readOwnTitle([ATLAS], '  Préparer Noël ')).toBe('Préparer Noël');
    expect(readOwnTitle([ATLAS], '   ')).toBeNull();
    expect(readOwnTitle([ATLAS], 'livrer la REVUE atlas')).toBeNull();
    expect(readOwnTitle([ATLAS, SPORT], 'reprendre le sport')).toBeNull();
    expect(readOwnTitle([ATLAS], 'a | b')).toBeNull();
    expect(readOwnTitle([ATLAS], '**gras**')).toBeNull();
  });
});

describe('addOwnCandidate', () => {
  it('appends the title as a bare own item and keeps it last', () => {
    const choices = keep([ATLAS, SPORT], ['Reprendre le sport']);
    const added = addOwnCandidate([SPORT], choices, [SPORT], 'Préparer Noël');
    expect(added.ownItems).toEqual([
      SPORT,
      { title: 'Préparer Noël', why: null, horizon: null, topic: null },
    ]);
    expect(added.choices.picks).toEqual(['reprendre le sport', 'preparer noel']);
  });
});

describe('selectWeekStart', () => {
  it('reads the Monday on or after the day the review ran', () => {
    expect(selectWeekStart('2026-12-06T18:00:00+01:00')).toBe('2026-12-07');
    expect(selectWeekStart('2026-12-07T08:00:00+01:00')).toBe('2026-12-07');
    expect(selectWeekStart('2026-12-08')).toBe('2026-12-14');
  });

  it('has no week without a readable date', () => {
    expect(selectWeekStart(null)).toBeNull();
    expect(selectWeekStart('hier soir')).toBeNull();
  });
});

describe('readHorizon and editHorizon', () => {
  it('reads the edited horizon of the same title, else the candidate one, else nothing', () => {
    const edited = editHorizon(
      new Map(),
      { ...ATLAS, title: 'livrer la REVUE atlas' },
      '2026-12-20',
    );
    expect(readHorizon(ATLAS, edited)).toBe('2026-12-20');
    expect(readHorizon(ACME, edited)).toBe('2026-12-12');
    expect(readHorizon(SPORT, edited)).toBe('');
    expect(readHorizon(ATLAS, editHorizon(edited, ATLAS, '2026-12-21'))).toBe('2026-12-21');
    expect(readHorizon(ACME, editHorizon(edited, ACME, ''))).toBe('');
  });
});

describe('buildFocusItems', () => {
  it('writes the kept candidates in rank order with their why, topic and horizon', () => {
    expect(buildFocusItems([ACME, ATLAS, SPORT], editHorizon(new Map(), ACME, ''))).toEqual([
      { title: 'Relancer Acme', why: 'Sans nouvelles.' },
      {
        title: 'Livrer la revue Atlas',
        why: 'La revue de jeudi décide du budget.',
        horizon: '2026-12-10',
        topic: 'second-brain/projets/revue-atlas',
      },
      { title: 'Reprendre le sport' },
    ]);
  });
});

describe('selectReadsPhase', () => {
  const loaded = { isPending: false, isError: false, errorUpdateCount: 0 };
  const firstLoad = { isPending: true, isError: false, errorUpdateCount: 0 };
  const failed = { isPending: false, isError: true, errorUpdateCount: 1 };
  const retrying = { isPending: true, isError: false, errorUpdateCount: 1 };

  it('is a first load while a read has neither data nor a past failure', () => {
    expect(selectReadsPhase([loaded, firstLoad])).toBe('first-load');
    expect(selectReadsPhase([failed, firstLoad])).toBe('first-load');
  });

  it('is retrying while a read that failed loads again without data', () => {
    expect(selectReadsPhase([retrying, loaded])).toBe('retrying');
    expect(selectReadsPhase([failed, retrying])).toBe('retrying');
  });

  it('has failed while a read holds an error and none loads', () => {
    expect(selectReadsPhase([loaded, failed])).toBe('failed');
  });

  it('is loaded once every read holds data', () => {
    expect(selectReadsPhase([loaded, loaded])).toBe('loaded');
    expect(selectReadsPhase([{ ...loaded, errorUpdateCount: 1 }, loaded])).toBe('loaded');
  });
});
