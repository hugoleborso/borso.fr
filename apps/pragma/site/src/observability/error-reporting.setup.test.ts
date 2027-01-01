// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import {
  tellEntryNoteUnsaved,
  tellSongsNotAdded,
  tellTakeIncident,
  tellTakeNotQueued,
  tellTakeNotUploaded,
} from '../lib/told-failures.setup';
import './error-reporting.setup';

const reporting = vi.hoisted(() => ({
  startErrorReporting: vi.fn(),
  recordTakeBreadcrumb: vi.fn(),
  reportBandAlert: vi.fn(),
  reportChangeStorageFailed: vi.fn(),
  reportEntryNoteSaveFailed: vi.fn(),
  reportReadBatchFailed: vi.fn(),
  reportSetlistBatchAddFailed: vi.fn(),
  reportStreaksReadFailed: vi.fn(),
  reportTakeQueueWriteFailed: vi.fn(),
  reportTakeUploadFailed: vi.fn(),
}));

vi.mock('./error-reporting.adapter', () => reporting);

const FAILURE = { stage: 'put', status: 500 } as const;
const REFUSAL = new Error('quota');

// @FollowsBlueprint test-pure-unit
it.each([
  ['a note not saved', () => tellEntryNoteUnsaved('s1'), reporting.reportEntryNoteSaveFailed, 's1'],
  ['songs not added', () => tellSongsNotAdded('s1'), reporting.reportSetlistBatchAddFailed, 's1'],
  [
    'a take not sent',
    () => tellTakeNotUploaded(FAILURE),
    reporting.reportTakeUploadFailed,
    FAILURE,
  ],
  [
    'a take not kept',
    () => tellTakeNotQueued(REFUSAL),
    reporting.reportTakeQueueWriteFailed,
    REFUSAL,
  ],
  [
    'a take sent again',
    () => tellTakeIncident('take_upload_retried'),
    reporting.recordTakeBreadcrumb,
    'take_upload_retried',
  ],
])('start-up reports %s', (_name, tell, report, told) => {
  tell();
  expect(report).toHaveBeenCalledExactlyOnceWith(told);
});
