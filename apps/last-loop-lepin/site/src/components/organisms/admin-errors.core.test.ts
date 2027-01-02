import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { RunnerPhotoRejectedError, RunnerPhotoUploadFailedError } from './runner-photo.errors';
import {
  forgetSettingsSaveFailure,
  ORGANISER_SIGN_OUT_FAILURE,
  selectEditionDeleteError,
  selectEditionSaveError,
  selectShownNames,
  selectEditionWriteError,
  selectPasswordResetError,
  selectCorrectionError,
  selectPunchError,
  selectSheetFailure,
  selectRegistrationActionError,
  selectRunnerCreateError,
  selectSettingsSaveError,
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

  it('names each part of the edition that changed meanwhile', () => {
    expect(
      selectEditionWriteError(
        new ApiError(409, {
          error: 'edition-part-changed',
          parts: ['startsAt', 'track'],
          current: null,
        }),
      ),
    ).toMatchObject({
      key: 'admin.setup.changed-meanwhile',
      changedParts: [{ labelKey: 'admin.setup.starts-at' }, { labelKey: 'admin.setup.gpx' }],
    });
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

  it.each([null, { error: 'not-a-known-code' }, { error: { issues: [] } }])(
    'says a sentence, and never the status, for an API failure it does not name',
    (body) => {
      expect(selectEditionWriteError(new ApiError(500, body))).toEqual({
        ...EMPTY_DETAIL_MESSAGE,
        key: 'registration.error.generic',
      });
    },
  );

  it.each([
    [401, 'sign-in-required', 'admin.session-expired'],
    [403, 'organiser-required', 'admin.organisers-only'],
    [404, 'edition-not-found', 'registration.error.edition-not-found'],
    [409, 'edition-already-exists', 'admin.setup.slug-taken'],
    [409, 'edition-already-started', 'admin.setup.edit-locked'],
  ])('names the refusal %i %s', (status, code, key) => {
    expect(selectEditionWriteError(new ApiError(status, { error: code })).key).toBe(key);
  });

  it('reports the error message for any other failure', () => {
    const message = selectEditionWriteError(new Error('network down'));
    expect(message.key).toBe('common.error-detail');
    expect(message.parameters.detail).toBe('network down');
  });

  it('names a missing connection instead of the text of the browser', () => {
    expect(selectEditionWriteError(new TypeError('Failed to fetch'))).toEqual({
      ...EMPTY_DETAIL_MESSAGE,
      key: 'self-punch.no-connection',
    });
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

  it('names a bib another runner of the edition holds', () => {
    expect(selectRunnerCreateError(new ApiError(409, { reason: 'bib-taken' })).key).toBe(
      'admin.runners.bib-taken',
    );
  });

  it('reports the error message otherwise', () => {
    expect(selectRunnerCreateError(new Error('nope')).key).toBe('common.error-detail');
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

describe('selectCorrectionError', () => {
  it('names the runner and the time typed when another organiser corrected it first', () => {
    const conflict = new ApiError(409, { error: 'change-conflict', fields: ['finishedAt'] });
    expect(selectCorrectionError(conflict, 'Alice', '07:42')).toEqual({
      key: 'admin.corrections.changed-meanwhile',
      parameters: { ...EMPTY_DETAIL_MESSAGE.parameters, name: 'Alice', detail: '07:42' },
    });
  });

  it('says any other refusal as a punch does', () => {
    const gone = new ApiError(404, { error: 'punch-not-found' });
    expect(selectCorrectionError(gone, 'Alice', '07:42')).toEqual(selectPunchError(gone, 'Alice'));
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

  it.each([
    [400, 'race-not-started', 'admin.punch.loop-not-started'],
    [400, 'race-finished', 'self-punch.rejected.race-finished'],
    [400, 'already-punched-this-loop', 'admin.punch.already-punched'],
    [400, 'already-out', 'admin.punch.already-out'],
    [400, 'runner-not-in-race', 'admin.punch.runner-not-in-edition'],
    [400, 'unknown-station', 'admin.punch.station-gone'],
    [404, 'punch-not-found', 'admin.punch.punch-gone'],
    [404, 'passage-not-found', 'admin.punch.punch-gone'],
  ])('names the refusal %i %s, with the runner', (status, code, key) => {
    expect(selectPunchError(new ApiError(status, { error: code }), 'Alice')).toEqual({
      key,
      parameters: { ...EMPTY_DETAIL_MESSAGE.parameters, name: 'Alice' },
    });
  });

  it('says that the connection is missing when the request never left', () => {
    expect(selectPunchError(new TypeError('Failed to fetch'), 'Alice').key).toBe(
      'self-punch.no-connection',
    );
  });
});

const LOST_ACCESS: readonly (readonly [string, Error, string])[] = [
  ['a lost session', new ApiError(401, { error: 'sign-in-required' }), 'admin.session-expired'],
  ['a lost right', new ApiError(403, { error: 'organiser-required' }), 'admin.organisers-only'],
  ['a lost network', new TypeError('Failed to fetch'), 'self-punch.no-connection'],
];

describe('selectRegistrationActionError', () => {
  it('reads the refusal of the server', () => {
    const refusal = new ApiError(409, { error: 'edition-not-found' });
    expect(selectRegistrationActionError(refusal).key).toBe('registration.error.edition-not-found');
  });

  it.each(LOST_ACCESS)('names %s', (_cause, error, key) => {
    expect(selectRegistrationActionError(error).key).toBe(key);
  });

  it('says a generic sentence for a refusal it does not know', () => {
    expect(selectRegistrationActionError(new ApiError(500, null)).key).toBe(
      'registration.error.generic',
    );
  });
});

describe('selectSheetFailure', () => {
  const failure = selectPasswordResetError(new Error('offline'));

  it('says in the sheet what the sheet did last', () => {
    expect(selectSheetFailure({ requestId: 'alice', failure }, 'alice', failure)).toBe(failure);
  });

  it('keeps out what another sheet, or another action, did', () => {
    const later = selectRegistrationActionError(new Error('offline'));
    expect(selectSheetFailure({ requestId: 'alice', failure }, 'bob', failure)).toBeNull();
    expect(selectSheetFailure({ requestId: 'alice', failure }, 'alice', later)).toBeNull();
    expect(selectSheetFailure(null, 'alice', later)).toBeNull();
  });
});

describe('selectPasswordResetError', () => {
  it('says that no account has this address', () => {
    expect(selectPasswordResetError(new ApiError(404, null)).key).toBe(
      'admin.password-reset.not-found',
    );
  });
});

function buildRefusal(stationName: string | null, part = 'stations') {
  return new ApiError(409, { error: 'edition-part-changed', changed: [{ part, stationName }] });
}

describe('selectShownNames', () => {
  it('names every part that fits on one line, and counts the others', () => {
    expect(selectShownNames([])).toBe('');
    expect(selectShownNames(['Nom', 'Fin'])).toBe('Nom, Fin');
    const [half, tail] = ['a'.repeat(19), 'b'.repeat(19)];
    expect(selectShownNames([half, tail])).toBe(`${half}, ${tail}`);
    expect(selectShownNames([half, `${tail}b`, 'Fin'])).toBe(`${half} +2`);
  });

  it('never cuts the first name, however long', () => {
    const name = 'a'.repeat(80);
    expect(selectShownNames([name, 'Fin'])).toBe(`${name} +1`);
  });
});

describe('selectEditionSaveError', () => {
  const inverted = new ApiError(400, { reason: 'ends-before-start' });
  const key = 'admin.setup.ends-before-start';

  it('leaves out only what already stands under the dates', () => {
    expect(selectEditionSaveError(inverted, key)).toBeNull();
    expect(selectEditionSaveError(inverted, null)?.key).toBe(key);
    expect(selectEditionSaveError(new TypeError('Failed to fetch'), key)?.key).toBe(
      'self-punch.no-connection',
    );
  });
});

const REFUSED_SAVES: typeof LOST_ACCESS = [
  ...LOST_ACCESS,
  [
    'a deleted edition',
    new ApiError(404, { error: 'edition-not-found' }),
    'registration.error.edition-not-found',
  ],
];

describe('selectSettingsSaveError', () => {
  it('names each setting and each station that changed meanwhile', () => {
    const changed = [
      { part: 'payeeIban', stationName: null },
      { part: 'stations', stationName: 'Col' },
    ];
    const refusal = new ApiError(409, { error: 'edition-part-changed', changed });
    expect(selectSettingsSaveError(refusal)).toMatchObject({
      key: 'admin.config.changed-meanwhile',
      changedParts: [{ labelKey: 'admin.config.iban' }, { name: 'Col' }],
    });
  });

  it.each(REFUSED_SAVES)('names %s', (_cause, error, key) => {
    expect(selectSettingsSaveError(error).key).toBe(key);
  });

  it('says that any other save failed', () => {
    expect(selectSettingsSaveError(new ApiError(500, null)).key).toBe('admin.config.save-failed');
    const { body } = buildRefusal('col');
    const unanswered = Object.assign(new TypeError('Failed to fetch'), { body });
    expect(selectSettingsSaveError(unanswered).key).toBe('self-punch.no-connection');
  });
});

describe('forgetSettingsSaveFailure', () => {
  it('forgets the refusal of a save, and nothing else', () => {
    const offline = new TypeError('Failed to fetch');
    const elsewhere = selectRegistrationActionError(offline);
    expect(forgetSettingsSaveFailure(selectSettingsSaveError(offline))).toBeNull();
    expect(forgetSettingsSaveFailure(elsewhere)).toBe(elsewhere);
    expect(forgetSettingsSaveFailure(selectSettingsSaveError(buildRefusal('col')))).toBeNull();
    expect(forgetSettingsSaveFailure(ORGANISER_SIGN_OUT_FAILURE)).toBe(ORGANISER_SIGN_OUT_FAILURE);
    expect(forgetSettingsSaveFailure(null)).toBeNull();
  });
});
