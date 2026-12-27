import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { ChangedMeanwhileUnreadError } from '../../lib/change-conflict.utils';
import { RunnerPhotoRejectedError, RunnerPhotoUploadFailedError } from './runner-photo.errors';
import {
  selectEditionDeleteError,
  selectEditionWriteError,
  selectPunchError,
  selectRegistrationActionErrorKey,
  selectRunnerCreateError,
  selectSettingsWriteError,
  selectShownFailure,
} from './admin-errors.core';

const ZOD_BODY = {
  error: { issues: [{ path: ['startsAt'], message: 'Invalid datetime' }] },
};

const GENERIC_MESSAGE = {
  key: 'common.error',
  parameters: { name: '', contentType: '' },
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

  it('says a field was changed meanwhile', () => {
    const body = { error: 'change-conflict', fields: ['displayName'] };
    expect(selectEditionWriteError(new ApiError(409, body)).key).toBe('common.changed-meanwhile');
    expect(selectSettingsWriteError(new ApiError(409, body)).key).toBe('common.changed-meanwhile');
  });

  it('says a field was changed meanwhile when its new value could not be read', () => {
    const unread = new ChangedMeanwhileUnreadError();
    expect(selectEditionWriteError(unread).key).toBe('common.changed-meanwhile-unread');
    expect(selectSettingsWriteError(unread).key).toBe('common.changed-meanwhile-unread');
  });

  it('says what to check when the values are refused, without the text of the validator', () => {
    expect(selectEditionWriteError(new ApiError(400, ZOD_BODY)).key).toBe(
      'admin.setup.invalid-input',
    );
  });

  it('names an edition that would end before it starts', () => {
    expect(
      selectEditionWriteError(new ApiError(400, { error: 'x', reason: 'ends-before-start' })).key,
    ).toBe('admin.setup.ends-before-start');
  });

  it('stays generic for an API failure it does not name', () => {
    expect(selectEditionWriteError(new ApiError(500, null)).key).toBe('common.error');
  });

  it.each([
    [new ApiError(401, { error: 'sign-in-required' }), 'common.session-lost'],
    [new ApiError(403, { error: 'organiser-required' }), 'admin.not-organiser'],
    [new TypeError('Failed to fetch'), 'common.no-connection'],
    [new Error('boom'), 'common.error'],
  ])('answers %s with a sentence of its own on every action', (error, key) => {
    expect(selectEditionWriteError(error).key).toBe(key);
    expect(selectSettingsWriteError(error).key).toBe(key);
    expect(selectRegistrationActionErrorKey(error)).toBe(key);
    expect(selectEditionDeleteError(error).key).toBe(key);
    expect(selectRunnerCreateError(error).key).toBe(key);
    expect(selectPunchError(error, 'Alice').key).toBe(key);
  });

  it('survives a rejection that carried nothing at all', () => {
    expect(selectEditionWriteError(null)).toEqual(GENERIC_MESSAGE);
  });

  it('leaves every parameter it does not fill empty', () => {
    expect(selectEditionWriteError(new ApiError(409, null))).toEqual({
      key: 'admin.setup.slug-taken',
      parameters: { name: '', contentType: '' },
    });
  });
});

describe('selectSettingsWriteError', () => {
  it('explains that the edition was deleted meanwhile', () => {
    expect(selectSettingsWriteError(new ApiError(404, null)).key).toBe('admin.setup.edition-gone');
  });

  it('never speaks of the name or the GPX, which the settings do not hold', () => {
    expect(selectSettingsWriteError(new ApiError(400, ZOD_BODY)).key).toBe('common.error');
  });
});

describe('selectRegistrationActionErrorKey', () => {
  it('names the refusal the server gave, an edition that is gone included', () => {
    expect(
      selectRegistrationActionErrorKey(new ApiError(404, { error: 'edition-not-found' })),
    ).toBe('registration.error.edition-not-found');
    expect(selectRegistrationActionErrorKey(new ApiError(409, { error: 'not-holding' }))).toBe(
      'registration.error.not-holding',
    );
  });
});

describe('selectEditionDeleteError', () => {
  it('explains that a started edition cannot be deleted', () => {
    expect(selectEditionDeleteError(new ApiError(409, null)).key).toBe('admin.setup.delete-locked');
  });

  it('explains that the edition was already deleted', () => {
    expect(selectEditionDeleteError(new ApiError(404, null)).key).toBe('admin.setup.edition-gone');
  });

  it('stays generic otherwise', () => {
    expect(selectEditionDeleteError(new Error('nope')).key).toBe('common.error');
  });

  it('survives a rejection that carried nothing at all', () => {
    expect(selectEditionDeleteError(undefined)).toEqual(GENERIC_MESSAGE);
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

  it('stays generic otherwise', () => {
    expect(selectRunnerCreateError(new ApiError(500, null)).key).toBe('common.error');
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

  it('says a photo was not sent, without the status of the answer', () => {
    const message = selectRunnerCreateError(new RunnerPhotoUploadFailedError(403));
    expect(message.key).toBe('admin.runners.upload-failed');
    expect(message.parameters).toEqual({ name: '', contentType: '' });
  });
});

describe('selectPunchError', () => {
  it('names the runner who already punched this loop', () => {
    const message = selectPunchError(new ApiError(409, null), 'Alice');
    expect(message.key).toBe('admin.punch.already-punched');
    expect(message.parameters.name).toBe('Alice');
  });

  it('stays generic otherwise', () => {
    expect(selectPunchError(new Error('offline'), 'Alice').key).toBe('common.error');
  });
});

describe('selectShownFailure', () => {
  const failure = selectEditionWriteError(new ApiError(400, { reason: 'ends-before-start' }));

  it('leaves out a failure the schedule already says under its dates', () => {
    expect(selectShownFailure(failure, 'admin.setup.ends-before-start')).toBeNull();
    expect(selectShownFailure(failure, null)).toBe(failure);
    expect(selectShownFailure(null, null)).toBeNull();
  });
});
