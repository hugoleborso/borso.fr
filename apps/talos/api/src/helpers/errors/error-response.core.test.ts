import { describe, expect, it } from 'vitest';
import { isMemoryConflict, isReportableFailure, selectErrorResponse } from './error-response.core';
import { TalosError } from './talos-error.types';

describe('selectErrorResponse', () => {
  it('answers the French message and the status of a named refusal', () => {
    expect(selectErrorResponse(new TalosError('todo-not-found'))).toEqual({
      body: { error: 'Tâche introuvable.' },
      status: 404,
    });
  });

  it('answers the detail message and extra fields a refusal carries', () => {
    expect(
      selectErrorResponse(
        new TalosError('memory-refused', {
          message: 'opération invalide',
          extra: { operationIndex: 2, error: 'ignored' },
        }),
      ),
    ).toEqual({ body: { error: 'opération invalide', operationIndex: 2 }, status: 400 });
  });

  it('hides the message of any other failure behind an unexpected error', () => {
    expect(selectErrorResponse(new Error('connection refused to 10.0.0.1'))).toEqual({
      body: { error: 'Erreur inattendue.' },
      status: 500,
    });
  });
});

describe('selectErrorResponse for a framework refusal', () => {
  it('answers a malformed request as invalid input', () => {
    expect(selectErrorResponse({ status: 400, message: 'Malformed JSON in request body' })).toEqual(
      {
        body: { error: 'Requête invalide.' },
        status: 400,
      },
    );
    expect(selectErrorResponse({ status: 499 }).status).toBe(400);
  });

  it('keeps a server-side status hidden', () => {
    expect(selectErrorResponse({ status: 503 }).status).toBe(500);
    expect(selectErrorResponse({ status: 399 }).status).toBe(500);
    expect(selectErrorResponse({ status: 400.5 }).status).toBe(500);
  });
});

describe('isReportableFailure', () => {
  it('reports a failure no refusal names', () => {
    expect(isReportableFailure(new Error('boom'))).toBe(true);
  });

  it.each(['memory-refused', 'memory-not-found', 'invalid-agent-token'] as const)(
    'reports a call of the assistant refused as %s',
    (code) => {
      expect(isReportableFailure(new TalosError(code))).toBe(true);
    },
  );

  it.each([
    new TalosError('memory-slug-absent'),
    new TalosError('todo-not-found'),
    { status: 400 },
  ])('leaves a named or client refusal unflagged: %o', (failure) => {
    expect(isReportableFailure(failure)).toBe(false);
  });
});

describe('isMemoryConflict', () => {
  it('knows the refusal of a write somebody else overtook from every other failure', () => {
    expect(isMemoryConflict(new TalosError('memory-conflict'))).toBe(true);
    expect(isMemoryConflict(new TalosError('memory-not-found'))).toBe(false);
    expect(isMemoryConflict({ code: 'memory-conflict' })).toBe(false);
  });
});
