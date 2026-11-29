import { describe, expect, it } from 'vitest';
import { TalosError } from '../helpers/errors/talos-error.types';
import {
  describeToolRefusal,
  serializeCompactly,
  shapeToolFailure,
  shapeToolRefusal,
  shapeToolResult,
} from './tool-result.core';

const TODO = { id: 'todo-1', addedOn: new Date('2026-11-29T10:00:00.000Z') };

// @FollowsBlueprint test-pure-unit
describe('shapeToolResult', () => {
  it('answers the service body as one text block, dates written as the route writes them', () => {
    expect(shapeToolResult({ todo: TODO })).toEqual({
      content: [
        { type: 'text', text: '{"todo":{"id":"todo-1","addedOn":"2026-11-29T10:00:00.000Z"}}' },
      ],
    });
  });
});

describe('shapeToolRefusal', () => {
  it('marks a refusal as an error carrying its code and message', () => {
    expect(shapeToolRefusal({ error: 'memory-not-found', message: 'introuvable' })).toEqual({
      isError: true,
      content: [{ type: 'text', text: '{"error":"memory-not-found","message":"introuvable"}' }],
    });
  });
});

describe('serializeCompactly', () => {
  it('leaves out the fields that are null, missing or empty text, at any depth', () => {
    expect(
      serializeCompactly({
        id: 'todo-1',
        dueDate: null,
        commitment: undefined,
        source: '',
        tags: [],
        position: 0,
        done: false,
        entry: { doneOn: null, text: 'Call' },
      }),
    ).toBe('{"id":"todo-1","tags":[],"position":0,"done":false,"entry":{"text":"Call"}}');
  });

  it('keeps the items of a list as they are', () => {
    expect(serializeCompactly({ order: ['a', null, ''] })).toBe('{"order":["a",null,""]}');
    expect(serializeCompactly(null)).toBe('null');
  });
});

describe('shapeToolFailure', () => {
  it('answers an internal error without the thrown message', () => {
    expect(shapeToolFailure()).toEqual({
      isError: true,
      content: [{ type: 'text', text: '{"error":"internal-error"}' }],
    });
  });
});

describe('describeToolRefusal', () => {
  it('reads the code, the default message and the details of a Talos refusal', () => {
    expect(describeToolRefusal(new TalosError('routine-run-not-found'))).toEqual({
      error: 'routine-run-not-found',
      message: 'Session introuvable.',
    });
    expect(
      describeToolRefusal(
        new TalosError('memory-refused', {
          message: 'opération invalide',
          extra: { operationIndex: 2, issues: [], error: 'ignored' },
        }),
      ),
    ).toEqual({
      error: 'memory-refused',
      message: 'opération invalide',
      operationIndex: 2,
      issues: [],
    });
  });

  it('answers nothing for any other thrown value', () => {
    expect(describeToolRefusal(new RangeError('boom'))).toBeNull();
  });
});
