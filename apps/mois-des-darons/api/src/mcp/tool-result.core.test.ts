import { describe, expect, it } from 'vitest';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { selectThrownOutcome, shapeToolAnswer, shapeToolError } from './tool-result.core';

// @FollowsBlueprint test-pure-unit
describe('shapeToolAnswer', () => {
  it('writes the body as one text, without its null fields at any depth', () => {
    expect(
      shapeToolAnswer({ title: 'Trier le garage', detail: null, own: { vote: null, points: 0 } }),
    ).toEqual({
      content: [{ type: 'text', text: '{"title":"Trier le garage","own":{"points":0}}' }],
    });
  });
});

describe('shapeToolError', () => {
  it('answers a refusal with its code', () => {
    expect(shapeToolError(new CompetitionRefusalError('vote-closed'))).toEqual({
      isError: true,
      content: [{ type: 'text', text: '{"error":"vote-closed"}' }],
    });
  });

  it('answers any other failure without its message', () => {
    expect(shapeToolError(new RangeError('connection reset'))).toEqual({
      isError: true,
      content: [{ type: 'text', text: '{"error":"unexpected-failure"}' }],
    });
  });
});

describe('selectThrownOutcome', () => {
  it('tells a refusal from a failure', () => {
    expect(selectThrownOutcome(new CompetitionRefusalError('vote-closed'))).toBe('refused');
    expect(selectThrownOutcome(new RangeError('connection reset'))).toBe('failed');
  });
});
