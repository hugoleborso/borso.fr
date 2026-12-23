import { describe, expect, it } from 'vitest';
import {
  buildLatestTextSaveState,
  type LatestTextSaveEvent,
  type LatestTextSaveState,
  planNextSave,
  reduceLatestTextSave,
  selectTextSaveDisplay,
  selectLatestTextSaveStatus,
  selectUnsentText,
  selectUntriedText,
} from './latest-text-save.utils';

function replay(
  events: readonly LatestTextSaveEvent[],
  start = buildLatestTextSaveState(''),
): LatestTextSaveState {
  return events.reduce(reduceLatestTextSave, start);
}

describe('buildLatestTextSaveState', () => {
  it('starts saved on the text the server holds', () => {
    const state = buildLatestTextSaveState('Finir sur le refrain');
    expect(state).toEqual({
      latestText: 'Finir sur le refrain',
      savedText: 'Finir sur le refrain',
      inFlightTexts: [],
      keptTexts: [],
      refusedText: null,
    });
    expect(selectLatestTextSaveStatus(state)).toBe('saved');
    expect(planNextSave(state)).toBeNull();
  });
});

describe('planNextSave', () => {
  it('sends the latest text once it differs from the saved one', () => {
    const state = replay([
      { kind: 'typed', text: 'F' },
      { kind: 'typed', text: 'Fi' },
    ]);
    expect(planNextSave(state)).toBe('Fi');
    expect(selectLatestTextSaveStatus(state)).toBe('unsaved');
  });

  it('sends nothing while a save is in flight', () => {
    const state = replay([
      { kind: 'typed', text: 'Fi' },
      { kind: 'saveStarted', text: 'Fi' },
      { kind: 'typed', text: 'Fin' },
    ]);
    expect(planNextSave(state)).toBeNull();
    expect(selectLatestTextSaveStatus(state)).toBe('saving');
  });

  it('sends the newer text when the older save settles', () => {
    const state = replay([
      { kind: 'typed', text: 'Fi' },
      { kind: 'saveStarted', text: 'Fi' },
      { kind: 'typed', text: 'Finir' },
      { kind: 'saveSucceeded', text: 'Fi' },
    ]);
    expect(state.savedText).toBe('Fi');
    expect(planNextSave(state)).toBe('Finir');
  });

  it('sends nothing when the text typed back equals the saved one', () => {
    const state = replay([
      { kind: 'typed', text: 'Fi' },
      { kind: 'saveStarted', text: 'Fi' },
      { kind: 'saveSucceeded', text: 'Fi' },
      { kind: 'typed', text: 'Fin' },
      { kind: 'typed', text: 'Fi' },
    ]);
    expect(planNextSave(state)).toBeNull();
    expect(selectLatestTextSaveStatus(state)).toBe('saved');
  });
});

describe('a save kept on the phone', () => {
  const KEPT: readonly LatestTextSaveEvent[] = [
    { kind: 'typed', text: 'Fi' },
    { kind: 'saveStarted', text: 'Fi' },
    { kind: 'saveKept', text: 'Fi' },
  ];

  it('is never said to be saved before the answer', () => {
    expect(selectLatestTextSaveStatus(replay(KEPT))).toBe('kept');
    const answered = replay([...KEPT, { kind: 'saveSucceeded', text: 'Fi' }]);
    expect(selectLatestTextSaveStatus(answered)).toBe('saved');
    const refused = replay([...KEPT, { kind: 'saveFailed', text: 'Fi' }]);
    expect(selectLatestTextSaveStatus(refused)).toBe('failed');
    expect(planNextSave(refused)).toBe('Fi');
  });

  it('lets a newer text leave, and does not send the kept one twice', () => {
    expect(planNextSave(replay(KEPT))).toBeNull();
    expect(planNextSave(replay([...KEPT, { kind: 'typed', text: 'Finir' }]))).toBe('Finir');
  });
});

describe('a failed save', () => {
  it('keeps the text, reports the failure and offers the text again', () => {
    const state = replay([
      { kind: 'typed', text: 'Fi' },
      { kind: 'saveStarted', text: 'Fi' },
      { kind: 'saveFailed', text: 'Fi' },
    ]);
    expect(state.latestText).toBe('Fi');
    expect(state.savedText).toBe('');
    expect(selectLatestTextSaveStatus(state)).toBe('failed');
    expect(planNextSave(state)).toBe('Fi');
  });

  it('clears the failure on the next attempt', () => {
    const state = replay([
      { kind: 'typed', text: 'Fi' },
      { kind: 'saveStarted', text: 'Fi' },
      { kind: 'saveFailed', text: 'Fi' },
      { kind: 'saveStarted', text: 'Fi' },
    ]);
    expect(state.refusedText).toBeNull();
  });
});

describe('selectUntriedText', () => {
  const REFUSED: readonly LatestTextSaveEvent[] = [
    { kind: 'typed', text: 'Fi' },
    { kind: 'saveStarted', text: 'Fi' },
    { kind: 'saveFailed', text: 'Fi' },
  ];

  it('is nothing for the text that was just refused, and the text typed since', () => {
    expect(selectUntriedText(replay(REFUSED))).toBeNull();
    expect(selectUntriedText(replay([...REFUSED, { kind: 'typed', text: 'Fin' }]))).toBe('Fin');
  });
});

describe('a success with nothing in flight', () => {
  it('keeps the saved text', () => {
    expect(
      replay([{ kind: 'saveSucceeded', text: 'a' }], buildLatestTextSaveState('a')).savedText,
    ).toBe('a');
  });
});

describe('selectTextSaveDisplay', () => {
  it('shows a failure and a save not answered yet whatever was typed', () => {
    expect(selectTextSaveDisplay('kept', false)).toBe('kept');
    expect(selectTextSaveDisplay('failed', false)).toBe('failed');
    expect(selectTextSaveDisplay('saving', false)).toBe('saving');
  });

  it('says Saved only once the person typed', () => {
    expect(selectTextSaveDisplay('saved', true)).toBe('saved');
    expect(selectTextSaveDisplay('saved', false)).toBe('none');
  });

  it('says nothing while the pause before a save runs', () => {
    expect(selectTextSaveDisplay('unsaved', true)).toBe('none');
  });
});

describe('selectUnsentText', () => {
  const TYPED_BEHIND_A_SAVE: readonly LatestTextSaveEvent[] = [
    { kind: 'typed', text: 'Fi' },
    { kind: 'saveStarted', text: 'Fi' },
    { kind: 'typed', text: 'Finir' },
  ];

  it('is the newest text while an older save is still on its way', () => {
    expect(selectUnsentText(replay(TYPED_BEHIND_A_SAVE))).toBe('Finir');
  });

  it('is nothing once that text is on its way too, or was the last one saved', () => {
    const bothSent = replay([...TYPED_BEHIND_A_SAVE, { kind: 'saveStarted', text: 'Finir' }]);
    expect(selectUnsentText(bothSent)).toBeNull();
    expect(selectUnsentText(buildLatestTextSaveState('Finir'))).toBeNull();
  });

  it('is the text typed back to the saved one while another text is on its way', () => {
    const typedBack = replay([
      { kind: 'saveStarted', text: 'Fi' },
      { kind: 'typed', text: '' },
    ]);
    expect(selectUnsentText(typedBack)).toBe('');
  });

  it('waits for both answers before the text is saved', () => {
    const oneAnswered = replay([
      ...TYPED_BEHIND_A_SAVE,
      { kind: 'saveStarted', text: 'Finir' },
      { kind: 'saveSucceeded', text: 'Fi' },
    ]);
    expect(oneAnswered.inFlightTexts).toEqual(['Finir']);
    expect(selectLatestTextSaveStatus(oneAnswered)).toBe('saving');
    const bothAnswered = reduceLatestTextSave(oneAnswered, {
      kind: 'saveSucceeded',
      text: 'Finir',
    });
    expect(selectLatestTextSaveStatus(bothAnswered)).toBe('saved');
  });

  it('forgets one send at a time when the same text left twice', () => {
    const sentTwice = replay([
      { kind: 'saveStarted', text: 'Fi' },
      { kind: 'saveStarted', text: 'Fi' },
      { kind: 'saveFailed', text: 'Fi' },
    ]);
    expect(sentTwice.inFlightTexts).toEqual(['Fi']);
  });
});
