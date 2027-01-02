import { z } from 'zod';
import { EDITION_ENDS_BEFORE_START_REASON } from '@domain/edition-limits.core';
import { EDITION_PART_CHANGED_ERROR } from '@domain/edition-merge.core';
import { BIB_TAKEN_REASON } from '@domain/runner-limits.core';
import { ApiError } from '../../lib/api-error';
import { listFieldsChangedMeanwhile } from '../../lib/change-conflict.utils';
import type { PhotoRejection } from './runner-form.core';
import { type PasswordResetErrorKey, selectPasswordResetErrorKey } from './password-reset.core';
import { type RegistrationErrorKey, selectRegistrationErrorKey } from './registration-status.core';
import { RunnerPhotoRejectedError, RunnerPhotoUploadFailedError } from './runner-photo.errors';
import { summariseZodError } from './setup-form.utils';

const CONFLICT_STATUS = 409;
const BAD_REQUEST_STATUS = 400;

export type AdminErrorKey =
  | 'admin.setup.slug-taken'
  | 'admin.setup.invalid-input'
  | 'admin.setup.invalid-input-detail'
  | 'admin.setup.ends-before-start'
  | 'admin.setup.delete-locked'
  | 'admin.setup.edit-locked'
  | 'admin.setup.changed-meanwhile'
  | 'admin.runners.slug-taken'
  | 'admin.runners.bib-taken'
  | 'admin.runners.photo-type-rejected'
  | 'admin.runners.photo-too-large'
  | 'admin.runners.upload-failed'
  | 'admin.punch.already-punched'
  | 'admin.punch.already-out'
  | 'admin.punch.loop-not-started'
  | 'admin.punch.punch-gone'
  | 'admin.corrections.changed-meanwhile'
  | 'admin.punch.runner-not-in-edition'
  | 'admin.punch.station-gone'
  | 'admin.session-expired'
  | 'admin.organisers-only'
  | 'admin.config.save-failed'
  | 'admin.config.changed-meanwhile'
  | RegistrationErrorKey
  | PasswordResetErrorKey
  | 'self-punch.rejected.race-finished'
  | 'self-punch.no-connection'
  | 'common.error-detail';

const EDITION_PART_LABEL_KEYS = {
  displayName: 'admin.setup.name',
  startsAt: 'admin.setup.starts-at',
  endsAt: 'admin.setup.ends-at',
  intervalMinutes: 'admin.setup.interval',
  track: 'admin.setup.gpx',
  status: 'account.registration.status',
} as const;

const SETTINGS_PART_LABEL_KEYS = {
  shotgunOpensAt: 'admin.config.shotgun-opens-at',
  soloSeats: 'admin.config.solo-seats',
  relaySeats: 'admin.config.relay-seats',
  relayTeamSize: 'admin.config.relay-team-size',
  priceCents: 'admin.config.price',
  relayPriceCents: 'admin.config.relay-price',
  payeeIban: 'admin.config.iban',
  weroHandle: 'admin.config.wero',
  whatsappUrl: 'admin.config.whatsapp',
  requiresLicenceOrPps: 'admin.config.requires-licence',
  stations: 'admin.config.stations',
  organiserEmails: 'admin.config.organisers',
} as const;

type EditionPartLabelKey = (typeof EDITION_PART_LABEL_KEYS)[keyof typeof EDITION_PART_LABEL_KEYS];
type SettingsPartLabelKey =
  (typeof SETTINGS_PART_LABEL_KEYS)[keyof typeof SETTINGS_PART_LABEL_KEYS];

export type ChangedPartName =
  | { readonly labelKey: EditionPartLabelKey | SettingsPartLabelKey }
  | { readonly name: string };

export interface AdminErrorMessage {
  readonly key: AdminErrorKey;
  readonly changedParts?: readonly ChangedPartName[];
  readonly isSettingsSave?: true;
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

const KEY_BY_REFUSAL_CODE: ReadonlyMap<string, AdminErrorKey> = new Map<string, AdminErrorKey>([
  ['race-not-started', 'admin.punch.loop-not-started'],
  ['race-finished', 'self-punch.rejected.race-finished'],
  ['already-punched-this-loop', 'admin.punch.already-punched'],
  ['already-out', 'admin.punch.already-out'],
  ['runner-not-in-race', 'admin.punch.runner-not-in-edition'],
  ['unknown-station', 'admin.punch.station-gone'],
  ['punch-not-found', 'admin.punch.punch-gone'],
  ['passage-not-found', 'admin.punch.punch-gone'],
  ['edition-not-found', 'registration.error.edition-not-found'],
  ['edition-already-started', 'admin.setup.edit-locked'],
  ['sign-in-required', 'admin.session-expired'],
  ['organiser-required', 'admin.organisers-only'],
]);

const refusalBodySchema = z.object({ error: z.string() });

function selectRefusalKey(body: unknown): AdminErrorKey | undefined {
  const refusal = refusalBodySchema.safeParse(body);
  return refusal.success ? KEY_BY_REFUSAL_CODE.get(refusal.data.error) : undefined;
}

function selectCauseKey(error: unknown): AdminErrorKey | undefined {
  if (error instanceof TypeError) return 'self-punch.no-connection';
  return error instanceof ApiError ? selectRefusalKey(error.body) : undefined;
}

function fallbackMessage(error: unknown, runnerName = ''): AdminErrorMessage {
  if (error instanceof ApiError) {
    return buildMessage(selectRefusalKey(error.body) ?? 'registration.error.generic', {
      name: runnerName,
    });
  }
  if (error instanceof TypeError) return buildMessage('self-punch.no-connection');
  return buildMessage('common.error-detail', { detail: readErrorDetail(error) });
}

const bibTakenBodySchema = z.object({ reason: z.literal(BIB_TAKEN_REASON) });

function isBibTaken(error: unknown): boolean {
  return error instanceof ApiError && bibTakenBodySchema.safeParse(error.body).success;
}

const endsBeforeStartBodySchema = z.object({ reason: z.literal(EDITION_ENDS_BEFORE_START_REASON) });

const editionPartChangedBodySchema = z.object({
  error: z.literal(EDITION_PART_CHANGED_ERROR),
  parts: z.array(
    z.enum(['displayName', 'startsAt', 'endsAt', 'intervalMinutes', 'track', 'status']),
  ),
});

const settingsPartChangedBodySchema = z.object({
  error: z.literal(EDITION_PART_CHANGED_ERROR),
  changed: z.array(
    z.object({
      part: z.enum([
        'shotgunOpensAt',
        'soloSeats',
        'relaySeats',
        'relayTeamSize',
        'priceCents',
        'relayPriceCents',
        'payeeIban',
        'weroHandle',
        'whatsappUrl',
        'requiresLicenceOrPps',
        'stations',
        'organiserEmails',
      ]),
      stationName: z.string().nullable(),
    }),
  ),
});

function readStatus(error: unknown): number | null {
  if (error instanceof ApiError) return error.status;
  return null;
}

/**
 * @Blueprint core-error-to-key
 * @BlueprintName Core Error To Translation Key
 * @BlueprintUsage Use for turning a thrown value into the message a screen shows, without putting a status code in a component.
 * @BlueprintDescription Takes `unknown`, narrows it with `instanceof ApiError` rather than a type assertion, and returns an `AdminErrorMessage` whose `key` is one of a closed union of translation keys plus the interpolation parameters that key needs. Every path ends in a message, because anything unnamed falls through to `fallbackMessage`, which names the refusal code of an `ApiError`, or says a generic sentence for a code it does not know, names a missing connection for the `TypeError` a refused `fetch` throws, and otherwise carries the error's own text under `common.error-detail`. The parameters object is always complete, so a component never has to check which fields a given key uses.
 */
export function selectEditionWriteError(error: unknown): AdminErrorMessage {
  if (!(error instanceof ApiError)) return fallbackMessage(error);
  if (error.status === CONFLICT_STATUS) {
    const changed = editionPartChangedBodySchema.safeParse(error.body);
    if (changed.success) {
      return {
        ...buildMessage('admin.setup.changed-meanwhile'),
        changedParts: changed.data.parts.map((part) => ({
          labelKey: EDITION_PART_LABEL_KEYS[part],
        })),
      };
    }
    return buildMessage(selectRefusalKey(error.body) ?? 'admin.setup.slug-taken');
  }
  if (error.status !== BAD_REQUEST_STATUS) return fallbackMessage(error);
  if (endsBeforeStartBodySchema.safeParse(error.body).success) {
    return buildMessage('admin.setup.ends-before-start');
  }
  const summary = summariseZodError(error.body);
  if (summary === null) return buildMessage('admin.setup.invalid-input');
  return buildMessage('admin.setup.invalid-input-detail', { summary });
}

export function selectEditionSaveError(
  error: unknown,
  scheduleErrorUnderTheDates: AdminErrorKey | null,
): AdminErrorMessage | null {
  const failure = selectEditionWriteError(error);
  return failure.key === scheduleErrorUnderTheDates ? null : failure;
}

export function selectEditionDeleteError(error: unknown): AdminErrorMessage {
  if (readStatus(error) === CONFLICT_STATUS) return buildMessage('admin.setup.delete-locked');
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
  return fallbackMessage(error);
}

export function selectPunchError(error: unknown, runnerName: string): AdminErrorMessage {
  if (readStatus(error) === CONFLICT_STATUS) {
    return buildMessage('admin.punch.already-punched', { name: runnerName });
  }
  return fallbackMessage(error, runnerName);
}

export function isChangedMeanwhile(error: unknown): boolean {
  return listFieldsChangedMeanwhile(error).length > 0;
}

export function selectCorrectionError(
  error: unknown,
  runnerName: string,
  typedTime: string,
): AdminErrorMessage {
  if (!isChangedMeanwhile(error)) return selectPunchError(error, runnerName);
  return buildMessage('admin.corrections.changed-meanwhile', {
    name: runnerName,
    detail: typedTime,
  });
}

export function selectRegistrationActionError(error: unknown): AdminErrorMessage {
  return buildMessage(selectCauseKey(error) ?? selectRegistrationErrorKey(error));
}

export interface SheetRefusal {
  readonly requestId: string;
  readonly failure: AdminErrorMessage | null;
}

export function selectSheetFailure(
  refusal: SheetRefusal | null,
  openRequestId: string,
  latestFailure: AdminErrorMessage | null,
): AdminErrorMessage | null {
  if (refusal?.requestId !== openRequestId) return null;
  if (refusal.failure !== latestFailure) return null;
  return latestFailure;
}

export function selectPasswordResetError(error: unknown): AdminErrorMessage {
  return buildMessage(selectPasswordResetErrorKey(error));
}

export function selectSettingsSaveError(error: unknown): AdminErrorMessage {
  const changed = settingsPartChangedBodySchema.safeParse(
    error instanceof ApiError ? error.body : null,
  );
  if (!changed.success) {
    return {
      ...buildMessage(selectCauseKey(error) ?? 'admin.config.save-failed'),
      isSettingsSave: true,
    };
  }
  return {
    ...buildMessage('admin.config.changed-meanwhile'),
    isSettingsSave: true,
    changedParts: changed.data.changed.map(({ part, stationName }) =>
      stationName === null ? { labelKey: SETTINGS_PART_LABEL_KEYS[part] } : { name: stationName },
    ),
  };
}

export function forgetSettingsSaveFailure(
  failure: AdminErrorMessage | null,
): AdminErrorMessage | null {
  return failure?.isSettingsSave === true ? null : failure;
}

const LONGEST_LIST_OF_CHANGED_NAMES = 40;
const NAME_SEPARATOR = ', ';

export function selectShownNames(names: readonly string[]): string {
  const [first = '', ...others] = names;
  let shown = first;
  let hiddenCount = others.length;
  for (const name of others) {
    const longer = `${shown}${NAME_SEPARATOR}${name}`;
    if (longer.length > LONGEST_LIST_OF_CHANGED_NAMES) break;
    shown = longer;
    hiddenCount -= 1;
  }
  return hiddenCount === 0 ? shown : `${shown} +${hiddenCount}`;
}

export const ORGANISER_SIGN_OUT_FAILURE: AdminErrorMessage = buildMessage(
  'registration.error.generic',
);
