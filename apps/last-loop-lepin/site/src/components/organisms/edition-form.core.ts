import {
  DEFAULT_INTERVAL_MINUTES,
  MAXIMUM_EDITION_NAME_LENGTH,
  MAXIMUM_EDITION_SLUG_LENGTH,
  MAXIMUM_INTERVAL_MINUTES,
  MINIMUM_EDITION_SLUG_LENGTH,
  MINIMUM_INTERVAL_MINUTES,
  SLUG_CHARACTERS_PATTERN,
  isEditionScheduleOrdered,
} from '@domain/edition-limits.core';
import { digestTrack } from '@domain/track-digest.core';
import { mergeFields } from '@domain/edition-merge.core';
import { z } from 'zod';
import { ApiError } from '../../lib/api-error';
import type { CreateEditionVariables, ReplaceEditionVariables } from '../../lib/queries/editions';
import type { RaceEditionDto } from '../../lib/race.types';
import { defaultEndsAt, defaultStartsAt, isoLocal, suggestNextSlug } from './setup-form.utils';

export const DEFAULT_EDITION_NAME = 'Last Loop Lépin';

export type ScheduleErrorKey = 'admin.setup.ends-before-start';

function readLocalDateTime(raw: string): Date | null {
  const moment = new Date(raw);
  if (Number.isNaN(moment.getTime())) return null;
  return moment;
}

export function selectScheduleErrorKey(startsAt: string, endsAt: string): ScheduleErrorKey | null {
  const start = readLocalDateTime(startsAt);
  const end = readLocalDateTime(endsAt);
  if (start === null || end === null) return null;
  if (isEditionScheduleOrdered(start, end)) return null;
  return 'admin.setup.ends-before-start';
}

export interface EditionSchedule {
  readonly startsAt: string;
  readonly endsAt: string;
}

export function moveEndsAtWithStartsAt(anchor: EditionSchedule, nextStartsAt: string): string {
  const start = readLocalDateTime(anchor.startsAt);
  const end = readLocalDateTime(anchor.endsAt);
  const nextStart = readLocalDateTime(nextStartsAt);
  if (start === null || end === null || nextStart === null) return anchor.endsAt;
  if (!isEditionScheduleOrdered(start, end)) return anchor.endsAt;
  return isoLocal(new Date(nextStart.getTime() + end.getTime() - start.getTime()));
}

export interface EditionFormValues {
  readonly slug: string;
  readonly displayName: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly intervalMinutes: string;
}

export interface EditedEdition extends EditionFormValues {
  readonly distanceMeters: number;
  readonly elevationGainMeters: number;
  readonly trackDigest: number;
}

export interface EditionEditValues extends EditedEdition {
  readonly seen: EditedEdition;
}

/**
 * @Blueprint core-form-schema
 * @BlueprintName Core Form Schema And Payload
 * @BlueprintUsage Use for the validation, the starting values and the request body of a form, kept out of the component that renders it.
 * @BlueprintDescription Declares the Zod schema the form's `validators` wrap, beside `buildCreateFormDefaults` and `buildEditFormDefaults` for the starting values and `buildCreateEditionPayload` and `buildReplaceEditionPayload` for the request bodies. All of it is pure, so the module carries the full coverage gate and two components share one contract. Every limit comes from `domain/`, which the back end's input schema reads too, so the form refuses exactly what the API would refuse. The schema itself stays here, because its fields are the strings a person types rather than the values the API receives, and importing the back end's would pull its Drizzle tables into the browser.
 */
export const editionFormValuesSchema = z
  .object({
    slug: z
      .string()
      .min(MINIMUM_EDITION_SLUG_LENGTH)
      .max(MAXIMUM_EDITION_SLUG_LENGTH)
      .regex(SLUG_CHARACTERS_PATTERN, 'lowercase letters, digits and dashes only'),
    displayName: z.string().min(1).max(MAXIMUM_EDITION_NAME_LENGTH),
    startsAt: z.string().min(1),
    endsAt: z.string().min(1),
    intervalMinutes: z.string().refine(
      (raw) => {
        const asNumber = Number.parseInt(raw, 10);
        return (
          Number.isInteger(asNumber) &&
          asNumber >= MINIMUM_INTERVAL_MINUTES &&
          asNumber <= MAXIMUM_INTERVAL_MINUTES
        );
      },
      { message: 'interval-out-of-range' },
    ),
  })
  .refine((values) => selectScheduleErrorKey(values.startsAt, values.endsAt) === null, {
    message: 'ends-before-start',
    path: ['endsAt'],
  });

export const editionEditValuesSchema = editionFormValuesSchema.safeExtend({
  distanceMeters: z.number(),
  elevationGainMeters: z.number(),
  trackDigest: z.number(),
  seen: z.custom<EditedEdition>(),
});

export function readIntervalMinutes(raw: string): number {
  const asNumber = Number.parseInt(raw, 10);
  if (!Number.isFinite(asNumber)) return DEFAULT_INTERVAL_MINUTES;
  return asNumber;
}

function buildBasePayload(values: EditionFormValues) {
  return {
    displayName: values.displayName,
    startsAt: new Date(values.startsAt).toISOString(),
    endsAt: new Date(values.endsAt).toISOString(),
    intervalMinutes: readIntervalMinutes(values.intervalMinutes),
  };
}

export function buildCreateEditionPayload(
  values: EditionFormValues,
  gpxXml: string,
): CreateEditionVariables {
  return { slug: values.slug, ...buildBasePayload(values), gpxXml };
}

export function buildReplaceEditionPayload(
  slug: string,
  values: EditionEditValues,
  gpxXml: string | null,
): ReplaceEditionVariables {
  const base = {
    slug,
    ...buildBasePayload(values),
    seen: {
      ...buildBasePayload(values.seen),
      trackDigest: values.seen.trackDigest,
    },
  };
  if (gpxXml === null) return base;
  return { ...base, gpxXml };
}

const savedEditionSchema = z.object({
  slug: z.string(),
  displayName: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  intervalMinutes: z.number(),
  gpx: z.object({
    distanceMeters: z.number(),
    elevationGainMeters: z.number(),
    trackJson: z.object({
      points: z.array(z.object({ lat: z.number(), lng: z.number() })).readonly(),
    }),
  }),
});

export type SavedEdition = Readonly<z.infer<typeof savedEditionSchema>>;

function readEditedEdition(edition: SavedEdition): EditedEdition {
  return {
    slug: edition.slug,
    displayName: edition.displayName,
    startsAt: isoLocal(new Date(edition.startsAt)),
    endsAt: isoLocal(new Date(edition.endsAt)),
    intervalMinutes: `${edition.intervalMinutes}`,
    distanceMeters: edition.gpx.distanceMeters,
    elevationGainMeters: edition.gpx.elevationGainMeters,
    trackDigest: digestTrack(edition.gpx),
  };
}

export function buildEditFormDefaults(edition: SavedEdition): EditionEditValues {
  const edited = readEditedEdition(edition);
  return { ...edited, seen: edited };
}

export function takeSavedEdition(
  { seen: _seen, ...typed }: EditionEditValues,
  base: EditedEdition,
  edition: SavedEdition,
): EditionEditValues {
  const saved = readEditedEdition(edition);
  return { ...mergeFields({ seen: base, wanted: typed, saved }).merged, seen: saved };
}

const editionRefusalSchema = z.object({ current: savedEditionSchema });

export function readRefusedEdition(error: unknown): SavedEdition | null {
  if (!(error instanceof ApiError)) return null;
  return editionRefusalSchema.safeParse(error.body).data?.current ?? null;
}

export function buildCreateFormDefaults(
  currentEdition: RaceEditionDto | null,
  now: Date,
): EditionFormValues {
  return {
    slug: suggestNextSlug(currentEdition?.slug),
    displayName: DEFAULT_EDITION_NAME,
    startsAt: defaultStartsAt(now),
    endsAt: defaultEndsAt(now),
    intervalMinutes: `${DEFAULT_INTERVAL_MINUTES}`,
  };
}

export type EditionStatusTransition = 'setup' | 'live' | 'finished';

const NEXT_TRANSITION_BY_STATUS = {
  setup: 'live',
  live: 'finished',
  finished: 'setup',
} as const;

export function selectNextTransition(edition: RaceEditionDto): EditionStatusTransition {
  return NEXT_TRANSITION_BY_STATUS[edition.status];
}

export function selectEditableEdition(edition: RaceEditionDto | null): RaceEditionDto | null {
  if (edition === null) return null;
  if (edition.status !== 'setup') return null;
  return edition;
}

export function selectStartedEdition(edition: RaceEditionDto | null): RaceEditionDto | null {
  if (edition === null) return null;
  if (edition.status === 'setup') return null;
  return edition;
}

export function selectCreateFormTitleKey(
  edition: RaceEditionDto | null,
): 'admin.setup.create-title' | 'admin.setup.create-another-title' {
  if (edition === null) return 'admin.setup.create-title';
  return 'admin.setup.create-another-title';
}

export interface EditionWrites {
  readonly isAnyBeingWritten: boolean;
  readonly isSaving: boolean;
  readonly isStarting: boolean;
  readonly isDeleting: boolean;
}

export interface EditionActionsView {
  readonly isBusy: boolean;
  readonly saveKey: 'admin.setup.updating' | 'admin.setup.update-action';
  readonly startKey: 'admin.setup.starting' | 'admin.setup.start-action';
  readonly deleteKey: 'admin.setup.deleting' | 'admin.setup.delete';
}

// @FollowsBlueprint core-view-projection
export function describeEditionActions(writes: EditionWrites): EditionActionsView {
  return {
    isBusy: writes.isSaving || writes.isAnyBeingWritten,
    saveKey: writes.isSaving ? 'admin.setup.updating' : 'admin.setup.update-action',
    startKey: writes.isStarting ? 'admin.setup.starting' : 'admin.setup.start-action',
    deleteKey: writes.isDeleting ? 'admin.setup.deleting' : 'admin.setup.delete',
  };
}
