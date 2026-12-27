import { z } from 'zod';
import {
  EDITION_ALREADY_STARTED_REASON,
  EDITION_ENDS_BEFORE_START_REASON,
} from '@domain/edition-limits.core';
import { BIB_TAKEN_REASON } from '@domain/runner-limits.core';
import { ApiError } from '../../lib/api-error';
import type { PhotoRejection } from './runner-form.core';
import { RunnerPhotoRejectedError, RunnerPhotoUploadFailedError } from './runner-photo.errors';
import { summariseZodError } from './setup-form.utils';

const CONFLICT_STATUS = 409;
const BAD_REQUEST_STATUS = 400;
const NOT_FOUND_STATUS = 404;

export type AdminErrorKey =
  | 'admin.setup.slug-taken'
  | 'admin.setup.invalid-input'
  | 'admin.setup.invalid-input-detail'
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
  | 'common.error-detail';

export interface AdminErrorMessage {
  readonly key: AdminErrorKey;
  readonly parameters: {
    readonly summary: string;
    readonly detail: string;
    readonly name: string;
    readonly contentType: string;
    readonly status: string;
  };
}

function buildMessage(
  key: AdminErrorKey,
  overrides: Partial<AdminErrorMessage['parameters']> = {},
) {
  return {
    key,
    parameters: { summary: '', detail: '', name: '', contentType: '', status: '', ...overrides },
  };
}

function readErrorDetail(error: unknown): string {
  if (error instanceof Error) return error.message;
  return '';
}

function fallbackMessage(error: unknown): AdminErrorMessage {
  return buildMessage('common.error-detail', { detail: readErrorDetail(error) });
}

const bibTakenBodySchema = z.object({ reason: z.literal(BIB_TAKEN_REASON) });

function isBibTaken(error: unknown): boolean {
  return error instanceof ApiError && bibTakenBodySchema.safeParse(error.body).success;
}

const endsBeforeStartBodySchema = z.object({ reason: z.literal(EDITION_ENDS_BEFORE_START_REASON) });

const alreadyStartedBodySchema = z.object({ error: z.literal(EDITION_ALREADY_STARTED_REASON) });

function readStatus(error: unknown): number | null {
  if (error instanceof ApiError) return error.status;
  return null;
}

/**
 * @Blueprint core-error-to-key
 * @BlueprintName Core Error To Translation Key
 * @BlueprintUsage Use for turning a thrown value into the message a screen shows, without putting a status code in a component.
 * @BlueprintDescription Takes `unknown`, narrows it with `instanceof ApiError` rather than a type assertion, and returns an `AdminErrorMessage` whose `key` is one of a closed union of translation keys plus the interpolation parameters that key needs. Every path ends in a message, because anything unnamed falls through to `fallbackMessage`, which carries the error's own text under `common.error-detail`. The parameters object is always complete, so a component never has to check which fields a given key uses.
 */
export function selectEditionWriteError(error: unknown): AdminErrorMessage {
  if (!(error instanceof ApiError)) return fallbackMessage(error);
  if (alreadyStartedBodySchema.safeParse(error.body).success) {
    return buildMessage('admin.setup.edit-locked');
  }
  if (error.status === CONFLICT_STATUS) return buildMessage('admin.setup.slug-taken');
  if (error.status === NOT_FOUND_STATUS) return buildMessage('admin.setup.edition-gone');
  if (error.status !== BAD_REQUEST_STATUS) return fallbackMessage(error);
  if (endsBeforeStartBodySchema.safeParse(error.body).success) {
    return buildMessage('admin.setup.ends-before-start');
  }
  const summary = summariseZodError(error.body);
  if (summary === null) return buildMessage('admin.setup.invalid-input');
  return buildMessage('admin.setup.invalid-input-detail', { summary });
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
    return buildMessage('admin.runners.upload-failed', { status: `${error.status}` });
  }
  if (isBibTaken(error)) return buildMessage('admin.runners.bib-taken');
  if (readStatus(error) === CONFLICT_STATUS) return buildMessage('admin.runners.slug-taken');
  if (readStatus(error) === NOT_FOUND_STATUS) return buildMessage('admin.setup.edition-gone');
  return fallbackMessage(error);
}

export function selectPunchError(error: unknown, runnerName: string): AdminErrorMessage {
  if (readStatus(error) === CONFLICT_STATUS) {
    return buildMessage('admin.punch.already-punched', { name: runnerName });
  }
  return fallbackMessage(error);
}
