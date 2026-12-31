import { vi } from 'vitest';
import { type FailureReports, reportToldFailures } from './told-failures.setup';

export function hearToldFailures() {
  const heard = {
    entryNoteUnsaved: vi.fn(),
    songsNotAdded: vi.fn(),
    takeNotUploaded: vi.fn(),
    takeNotQueued: vi.fn(),
    takeIncidentMet: vi.fn(),
  } satisfies FailureReports;
  reportToldFailures(heard);
  return heard;
}
