import {
  MAXIMUM_BIB,
  MAXIMUM_RUNNER_NAME_LENGTH,
  MINIMUM_BIB,
  PHOTO_CONTENT_TYPES,
  type PhotoContentType,
} from '@domain/runner-limits.core';
import { z } from 'zod';

export const MINIMUM_NAME_LENGTH = 2;
const BYTES_PER_KIBIBYTE = 1_024;
const BYTES_PER_MEBIBYTE = BYTES_PER_KIBIBYTE * BYTES_PER_KIBIBYTE;
const MAXIMUM_PHOTO_MEBIBYTES = 5;
const MAXIMUM_PHOTO_BYTES = MAXIMUM_PHOTO_MEBIBYTES * BYTES_PER_MEBIBYTE;

export interface RunnerFormValues {
  readonly displayName: string;
  readonly bib: string;
}

export const RUNNER_FORM_DEFAULTS: RunnerFormValues = { displayName: '', bib: '' };

// @FollowsBlueprint core-form-schema
export const runnerFormValuesSchema = z.object({
  displayName: z.string().trim().min(MINIMUM_NAME_LENGTH).max(MAXIMUM_RUNNER_NAME_LENGTH),
  bib: z
    .string()
    .refine((raw) => Number.isInteger(Number.parseInt(raw, 10)), { message: 'bib-required' })
    .refine(
      (raw) => {
        const asNumber = Number.parseInt(raw, 10);
        return asNumber >= MINIMUM_BIB && asNumber <= MAXIMUM_BIB;
      },
      { message: 'bib-out-of-range' },
    ),
});

export function readBibNumber(raw: string): number {
  return Number.parseInt(raw, 10);
}

export type PhotoRejection = 'unsupported-type' | 'too-large' | null;

export interface PhotoDescriptor {
  readonly contentType: string;
  readonly sizeBytes: number;
}

export function selectPhotoRejection(photo: PhotoDescriptor): PhotoRejection {
  const isSupported = PHOTO_CONTENT_TYPES.some((type) => type === photo.contentType);
  if (!isSupported) return 'unsupported-type';
  if (photo.sizeBytes > MAXIMUM_PHOTO_BYTES) return 'too-large';
  return null;
}

export function readPhotoContentType(rawContentType: string): PhotoContentType | null {
  return PHOTO_CONTENT_TYPES.find((type) => type === rawContentType) ?? null;
}

export type RunnerPanelTab = 'list' | 'add';

export type RunnerPanelBody = 'add' | 'unread' | 'empty' | 'list';

export interface RunnerPanelFacts {
  readonly tab: RunnerPanelTab;
  readonly runnerCount: number | null;
  readonly isCreating: boolean;
  readonly isUploading: boolean;
}

export interface RunnerPanelView {
  readonly body: RunnerPanelBody;
  readonly isSending: boolean;
  readonly submitKey: 'admin.runners.sending' | 'admin.runners.add';
}

function selectRunnerPanelBody(tab: RunnerPanelTab, runnerCount: number | null): RunnerPanelBody {
  if (tab === 'add') return 'add';
  if (runnerCount === null) return 'unread';
  return runnerCount === 0 ? 'empty' : 'list';
}

// @FollowsBlueprint core-view-projection
export function describeRunnerPanel(facts: RunnerPanelFacts): RunnerPanelView {
  const isSending = facts.isCreating || facts.isUploading;
  return {
    body: selectRunnerPanelBody(facts.tab, facts.runnerCount),
    isSending,
    submitKey: isSending ? 'admin.runners.sending' : 'admin.runners.add',
  };
}
