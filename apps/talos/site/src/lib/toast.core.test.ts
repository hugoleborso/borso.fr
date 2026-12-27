import { describe, expect, it } from 'vitest';
import { buildFailureToast, isFailureToast, selectToastDuration } from './toast.core';

describe('selectToastDuration', () => {
  const undo = { label: 'Annuler', onAction: () => undefined };

  it('lets a confirmation go after four seconds', () => {
    expect(selectToastDuration({ tone: 'neutral' })).toBe(4000);
    expect(selectToastDuration({ tone: 'success' })).toBe(4000);
    expect(selectToastDuration({ tone: 'info' })).toBe(4000);
  });

  it('leaves six seconds to a confirmation that can be undone', () => {
    expect(selectToastDuration({ tone: 'success', action: undo })).toBe(6000);
  });

  it('keeps a failure on screen until the owner closes it', () => {
    expect(selectToastDuration({ tone: 'danger' })).toBeNull();
    expect(selectToastDuration({ tone: 'danger', action: undo })).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('isFailureToast', () => {
  it('is true of a failure alone', () => {
    expect(isFailureToast({ tone: 'danger' })).toBe(true);
    expect(isFailureToast({ tone: 'neutral' })).toBe(false);
    expect(isFailureToast(null)).toBe(false);
  });
});

describe('buildFailureToast', () => {
  const fallback = "La todo n'a pas pu être enregistrée.";

  it('shows the French message the API answered', () => {
    expect(buildFailureToast({ body: { error: 'Cette tâche existe déjà.' } }, fallback)).toEqual({
      tone: 'danger',
      message: 'Cette tâche existe déjà.',
    });
  });

  it('falls back to the screen message when the API said nothing usable', () => {
    for (const failure of [
      null,
      'texte',
      new Error('réseau'),
      { body: null },
      { body: 'texte' },
      { body: {} },
      { body: { error: 42 } },
      { body: { error: ['Cette tâche existe déjà.'] } },
      { body: { error: '' } },
    ]) {
      expect(buildFailureToast(failure, fallback)).toEqual({ tone: 'danger', message: fallback });
    }
  });
});
