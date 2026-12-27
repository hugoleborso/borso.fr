import { z } from 'zod';
import { EDITION_ALREADY_STARTED_REASON } from '@domain/edition-limits.core';
import { BIB_TAKEN_REASON } from '@domain/runner-limits.core';
import { ApiError } from '../../lib/api-error';
import {
  ChangedMeanwhileUnreadError,
  isEndsBeforeStart,
  listFieldsChangedMeanwhile,
} from '../../lib/change-conflict.utils';
import { type RegistrationErrorKey, selectRegistrationErrorKey } from './registration-status.core';
import type { PhotoRejection } from './runner-form.core';
import { RunnerPhotoRejectedError, RunnerPhotoUploadFailedError } from './runner-photo.errors';

const CONFLICT_STATUS = 409;
const BAD_REQUEST_STATUS = 400;
const UNAUTHORIZED_STATUS = 401;
const FORBIDDEN_STATUS = 403;
const NOT_FOUND_STATUS = 404;

export type AdminErrorKey =
  | 'admin.setup.slug-taken'
  | 'admin.setup.invalid-input'
  | 'admin.setup.ends-before-start'
  | 'admin.setup.delete-locked'
  | 'admin.setup.edit-locked'
  | 'admin.setup.edition-gone'
  | 'admin.runners.slug-taken'
  | 'admin.runners.bib-taken'
  | 'admin.runners.photo-type-rejected'
  | 'admin.runners.photo-too-large'
  | 'admin.runners.upload-failed'
  | 'admin.punch.already-punched'
  | 'admin.not-organiser'
  | 'common.changed-meanwhile'
  | 'common.changed-meanwhile-unread'
  | 'common.session-lost'
  | 'common.no-connection'
  | 'common.error';

export interface AdminErrorMessage {
  readonly key: AdminErrorKey;
  readonly parameters: {
    readonly name: string;
    readonly contentType: string;
  };
}

function buildMessage(
  key: AdminErrorKey,
  overrides: Partial<AdminErrorMessage['parameters']> = {},
) {
  return {
    key,
    parameters: { name: '', contentType: '', ...overrides },
  };
}

function fallbackMessage(error: unknown): AdminErrorMessage {
  if (readStatus(error) === UNAUTHORIZED_STATUS) return buildMessage('common.session-lost');
  if (readStatus(error) === FORBIDDEN_STATUS) return buildMessage('admin.not-organiser');
  if (error instanceof TypeError) return buildMessage('common.no-connection');
  return buildMessage('common.error');
}

const bibTakenBodySchema = z.object({ reason: z.literal(BIB_TAKEN_REASON) });

function isBibTaken(error: unknown): boolean {
  return error instanceof ApiError && bibTakenBodySchema.safeParse(error.body).success;
}

const alreadyStartedBodySchema = z.object({ error: z.literal(EDITION_ALREADY_STARTED_REASON) });

function readStatus(error: unknown): number | null {
  if (error instanceof ApiError) return error.status;
  return null;
}

// @FollowsBlueprint core-error-to-key
export function selectSettingsWriteError(error: unknown): AdminErrorMessage {
  if (error instanceof ChangedMeanwhileUnreadError) {
    return buildMessage('common.changed-meanwhile-unread');
  }
  if (listFieldsChangedMeanwhile(error).length > 0) return buildMessage('common.changed-meanwhile');
  if (readStatus(error) === NOT_FOUND_STATUS) return buildMessage('admin.setup.edition-gone');
  return fallbackMessage(error);
}

/**
 * @Blueprint core-error-to-key
 * @BlueprintName Core Error To Translation Key
 * @BlueprintUsage Use for turning a thrown value into the message a screen shows, without putting a status code in a component.
 * @BlueprintDescription Takes `unknown`, narrows it with `instanceof ApiError` rather than a type assertion, and returns an `AdminErrorMessage` whose `key` is one of a closed union of translation keys plus the interpolation parameters that key needs. Every path ends in a message, because anything unnamed falls through to `fallbackMessage`, which names a lost session and a lost network and never shows the error's own text. The parameters object is always complete, so a component never has to check which fields a given key uses.
 */
export function selectEditionWriteError(error: unknown): AdminErrorMessage {
  if (!(error instanceof ApiError) || listFieldsChangedMeanwhile(error).length > 0) {
    return selectSettingsWriteError(error);
  }
  if (alreadyStartedBodySchema.safeParse(error.body).success) {
    return buildMessage('admin.setup.edit-locked');
  }
  if (error.status === CONFLICT_STATUS) return buildMessage('admin.setup.slug-taken');
  if (error.status !== BAD_REQUEST_STATUS) return selectSettingsWriteError(error);
  if (isEndsBeforeStart(error)) {
    return buildMessage('admin.setup.ends-before-start');
  }
  return buildMessage('admin.setup.invalid-input');
}

export function selectEditionDeleteError(error: unknown): AdminErrorMessage {
  if (readStatus(error) === CONFLICT_STATUS) return buildMessage('admin.setup.delete-locked');
  if (readStatus(error) === NOT_FOUND_STATUS) return buildMessage('admin.setup.edition-gone');
  return fallbackMessage(error);
}

const PHOTO_KEY_BY_REJECTION: Readonly<
  Record<
    Exclude<PhotoRejection, null>,
    'admin.runners.photo-type-rejected' | 'admin.runners.photo-too-large'
  >
> = {
  'unsupported-type': 'admin.runners.photo-type-rejected',
  'too-large': 'admin.runners.photo-too-large',
};

export function selectRunnerCreateError(error: unknown): AdminErrorMessage {
  if (error instanceof RunnerPhotoRejectedError) {
    return buildMessage(PHOTO_KEY_BY_REJECTION[error.rejection], {
      contentType: error.contentType,
    });
  }
  if (error instanceof RunnerPhotoUploadFailedError) {
    return buildMessage('admin.runners.upload-failed');
  }
  if (isBibTaken(error)) return buildMessage('admin.runners.bib-taken');
  if (readStatus(error) === CONFLICT_STATUS) return buildMessage('admin.runners.slug-taken');
  if (readStatus(error) === NOT_FOUND_STATUS) return buildMessage('admin.setup.edition-gone');
  return fallbackMessage(error);
}

export function selectRegistrationActionErrorKey(
  error: unknown,
): RegistrationErrorKey | AdminErrorKey {
  const key = selectRegistrationErrorKey(error);
  return key === 'registration.error.generic' ? fallbackMessage(error).key : key;
}

export function selectPunchError(error: unknown, runnerName: string): AdminErrorMessage {
  if (readStatus(error) === CONFLICT_STATUS) {
    return buildMessage('admin.punch.already-punched', { name: runnerName });
  }
  return fallbackMessage(error);
}

export function selectShownFailure(
  failure: AdminErrorMessage | null,
  scheduleErrorKey: AdminErrorKey | null,
): AdminErrorMessage | null {
  return failure?.key === scheduleErrorKey ? null : failure;
}
