/** @Feature takes */

import { useRef, useState } from 'react';
import { tellTakeIncident } from '../../lib/told-failures.setup';
import { readBrowserRecorderEnvironment, startRecording } from '../../lib/recorder.adapter';
import type { ActiveRecording, RecordingOutcome } from '../../lib/recorder.core';
import { roundDurationSeconds } from '../../lib/take-queue.core';
import { queueTake } from '../../lib/take-queue.setup';
import {
  decidePhaseAfterQueueing,
  type RecordingSheetPhase,
  type RecordingSheetView,
  selectPhaseAfterStart,
  selectRecordingSheetView,
} from './recording-sheet.core';

export interface RecordingSubject {
  readonly songId: string;
  readonly songTitle: string;
  readonly sessionId: string | null;
  readonly isFromPracticeMode?: boolean;
}

export interface RecordingSheetController {
  readonly subject: RecordingSubject | null;
  readonly view: RecordingSheetView;
  readonly isUploadOpen: boolean;
  readonly start: (subject: RecordingSubject) => Promise<void>;
  readonly stop: () => Promise<void>;
  readonly close: () => void;
  readonly uploadInstead: () => void;
  readonly closeUpload: () => void;
}

interface SongRecording {
  readonly recorded: RecordingSubject;
  readonly active: ActiveRecording;
}

const CLOSED: RecordingSheetPhase = { kind: 'closed' };
const SAVING: RecordingSheetPhase = { kind: 'saving' };
const STARTING: RecordingSheetPhase = { kind: 'starting' };

// @FollowsBlueprint hook-timer-owned-by-handlers
export function useRecordingSheet(): RecordingSheetController {
  const [phase, setPhase] = useState<RecordingSheetPhase>(CLOSED);
  const [subject, setSubject] = useState<RecordingSubject | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const recording = useRef<SongRecording | null>(null);
  const view = selectRecordingSheetView(phase);

  const keep = async (recorded: RecordingSubject, outcome: RecordingOutcome): Promise<void> => {
    const queueing = await queueTake(
      {
        songId: recorded.songId,
        sessionId: recorded.sessionId,
        recordedAt: new Date(outcome.startedAtEpochMilliseconds),
        durationSeconds: roundDurationSeconds(outcome.durationMilliseconds),
        rawContentType: outcome.contentType,
        source: 'live',
        isFromPracticeMode: recorded.isFromPracticeMode === true,
      },
      outcome.audio,
    );
    setPhase(
      decidePhaseAfterQueueing({
        end: outcome.kind,
        result: queueing,
        songTitle: recorded.songTitle,
        contentType: outcome.contentType,
        readDownloadUrl: () => URL.createObjectURL(outcome.audio),
      }),
    );
  };

  const start = async (recorded: RecordingSubject): Promise<void> => {
    setSubject(recorded);
    setPhase(STARTING);
    const keepInterrupted = (outcome: RecordingOutcome): void => {
      recording.current = null;
      tellTakeIncident('RecordingInterrupted');
      setPhase(SAVING);
      void keep(recorded, outcome);
    };
    const answer = await startRecording(readBrowserRecorderEnvironment(), keepInterrupted);
    recording.current = 'recording' in answer ? { recorded, active: answer.recording } : null;
    setPhase(selectPhaseAfterStart(answer));
  };

  const stop = async (): Promise<void> => {
    const current = recording.current;
    if (current === null) return;
    recording.current = null;
    setPhase(SAVING);
    await keep(current.recorded, await current.active.stop());
  };

  return {
    subject,
    view,
    isUploadOpen,
    start,
    stop,
    close: () => {
      const { download } = view;
      if (download !== null) URL.revokeObjectURL(download.url);
      setPhase(CLOSED);
    },
    uploadInstead: () => {
      setPhase(CLOSED);
      setIsUploadOpen(true);
    },
    closeUpload: () => setIsUploadOpen(false),
  };
}
