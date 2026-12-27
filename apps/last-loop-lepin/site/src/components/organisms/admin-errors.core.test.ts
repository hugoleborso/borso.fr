import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { RunnerPhotoRejectedError, RunnerPhotoUploadFailedError } from './runner-photo.errors';
import {
  selectEditionDeleteError,
  selectEditionWriteError,
  selectPunchError,
  selectRunnerCreateError,
} from './admin-errors.core';

const ZOD_BODY = {
  error: { issues: [{ path: ['startsAt'], message: 'Invalid datetime' }] },
};

const EMPTY_DETAIL_MESSAGE = {
  key: 'common.error-detail',
  parameters: { summary: '', detail: '', name: '', contentType: '', status: '' },
};

// @FollowsBlueprint test-pure-unit
describe('selectEditionWriteError', () => {
  it('names a slug collision', () => {
    expect(selectEditionWriteError(new ApiError(409, null)).key).toBe('admin.setup.slug-taken');
  });

  it('explains that a started edition cannot be changed', () => {
    expect(
      selectEditionWriteError(new ApiError(409, { error: 'edition-already-started' })).key,
    ).toBe('admin.setup.edit-locked');
  });

  it('explains that the edition was deleted meanwhile', () => {
    expect(selectEditionWriteError(new ApiError(404, null)).key).toBe('admin.setup.edition-gone');
  });

  it('summarises the failing field when the API sent a validation body', () => {
    const message = selectEditionWriteError(new ApiError(400, ZOD_BODY));
    expect(message.key).toBe('admin.setup.invalid-input-detail');
    expect(message.parameters.summary).toBe('startsAt: Invalid datetime');
  });

  it('falls back to the generic message when the body is not a validation body', () => {
    expect(selectEditionWriteError(new ApiError(400, null)).key).toBe('admin.setup.invalid-input');
  });

  it('names an edition that would end before it starts', () => {
    expect(
      selectEditionWriteError(new ApiError(400, { error: 'x', reason: 'ends-before-start' })).key,
    ).toBe('admin.setup.ends-before-start');
  });

  it('reports the error message for an API failure it does not name', () => {
    expect(selectEditionWriteError(new ApiError(500, null)).key).toBe('common.error-detail');
  });

  it('reports the error message for any other failure', () => {
    const message = selectEditionWriteError(new Error('network down'));
    expect(message.key).toBe('common.error-detail');
    expect(message.parameters.detail).toBe('network down');
  });

  it('reports an empty detail for a thrown value that is not an error', () => {
    expect(selectEditionWriteError('boom').parameters.detail).toBe('');
  });

  it('survives a rejection that carried nothing at all', () => {
    expect(selectEditionWriteError(null)).toEqual(EMPTY_DETAIL_MESSAGE);
  });

  it('leaves every parameter it does not fill empty', () => {
    expect(selectEditionWriteError(new ApiError(409, null))).toEqual({
      key: 'admin.setup.slug-taken',
      parameters: { summary: '', detail: '', name: '', contentType: '', status: '' },
    });
  });
});

describe('selectEditionDeleteError', () => {
  it('explains that a started edition cannot be deleted', () => {
    expect(selectEditionDeleteError(new ApiError(409, null)).key).toBe('admin.setup.delete-locked');
  });

  it('explains that the edition was already deleted', () => {
    expect(selectEditionDeleteError(new ApiError(404, null)).key).toBe('admin.setup.edition-gone');
  });

  it('reports the error message otherwise', () => {
    expect(selectEditionDeleteError(new Error('nope')).key).toBe('common.error-detail');
  });

  it('survives a rejection that carried nothing at all', () => {
    expect(selectEditionDeleteError(undefined)).toEqual(EMPTY_DETAIL_MESSAGE);
  });
});

describe('selectRunnerCreateError', () => {
  it('names a runner slug collision', () => {
    expect(selectRunnerCreateError(new ApiError(409, null)).key).toBe('admin.runners.slug-taken');
  });

  it('explains that the edition of the runner was deleted meanwhile', () => {
    expect(selectRunnerCreateError(new ApiError(404, null)).key).toBe('admin.setup.edition-gone');
  });

  it('names a bib another runner of the edition holds', () => {
    expect(selectRunnerCreateError(new ApiError(409, { reason: 'bib-taken' })).key).toBe(
      'admin.runners.bib-taken',
    );
  });

  it('reports the error message otherwise', () => {
    expect(selectRunnerCreateError(new ApiError(500, null)).key).toBe('common.error-detail');
  });

  it('names the format a photo was refused for', () => {
    const message = selectRunnerCreateError(
      new RunnerPhotoRejectedError('unsupported-type', 'image/gif'),
    );
    expect(message.key).toBe('admin.runners.photo-type-rejected');
    expect(message.parameters.contentType).toBe('image/gif');
  });

  it('explains a photo refused for its size', () => {
    expect(
      selectRunnerCreateError(new RunnerPhotoRejectedError('too-large', 'image/png')).key,
    ).toBe('admin.runners.photo-too-large');
  });

  it('reports the status of a failed upload', () => {
    const message = selectRunnerCreateError(new RunnerPhotoUploadFailedError(403));
    expect(message.key).toBe('admin.runners.upload-failed');
    expect(message.parameters.status).toBe('403');
  });
});

describe('selectPunchError', () => {
  it('names the runner who already punched this loop', () => {
    const message = selectPunchError(new ApiError(409, null), 'Alice');
    expect(message.key).toBe('admin.punch.already-punched');
    expect(message.parameters.name).toBe('Alice');
  });

  it('reports the error message otherwise', () => {
    expect(selectPunchError(new Error('offline'), 'Alice').key).toBe('common.error-detail');
  });
});
