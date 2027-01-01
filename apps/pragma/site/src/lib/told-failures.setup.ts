import { createListeners } from './listeners.utils';
import type { TakeStepFailure } from './take-queue.core';

export type TakeIncident = 'RecordingInterrupted' | 'take_upload_retried';

export interface FailureReports {
  readonly entryNoteUnsaved: (setlistId: string) => void;
  readonly songsNotAdded: (setlistId: string) => void;
  readonly takeNotUploaded: (failure: TakeStepFailure) => void;
  readonly takeNotQueued: (error: unknown) => void;
  readonly takeIncidentMet: (incident: TakeIncident) => void;
}

const entryNoteUnsaved = createListeners<string>();
const songsNotAdded = createListeners<string>();
const takeNotUploaded = createListeners<TakeStepFailure>();
const takeNotQueued = createListeners<unknown>();
const takeIncidentMet = createListeners<TakeIncident>();

export const tellEntryNoteUnsaved = entryNoteUnsaved.emit;
export const tellSongsNotAdded = songsNotAdded.emit;
export const tellTakeNotUploaded = takeNotUploaded.emit;
export const tellTakeNotQueued = takeNotQueued.emit;
export const tellTakeIncident = takeIncidentMet.emit;

// @FollowsBlueprint machine-singleton
export function reportToldFailures(reports: FailureReports): void {
  entryNoteUnsaved.add(reports.entryNoteUnsaved);
  songsNotAdded.add(reports.songsNotAdded);
  takeNotUploaded.add(reports.takeNotUploaded);
  takeNotQueued.add(reports.takeNotQueued);
  takeIncidentMet.add(reports.takeIncidentMet);
}
