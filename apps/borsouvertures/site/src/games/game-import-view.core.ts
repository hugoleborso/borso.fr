import type { GameImportProgress } from './game-import.types';

export type ImportAction = 'import' | 'resume' | 'refresh' | 'stop';

export type ImportMessage =
  | 'none'
  | 'start'
  | 'months'
  | 'pages'
  | 'imported'
  | 'nothing'
  | 'stopped'
  | 'unknown-player'
  | 'refused'
  | 'offline'
  | 'unreadable';

function selectImportAction(
  { status, canResume }: GameImportProgress,
  storedCount: number,
): ImportAction {
  if (status === 'running') return 'stop';
  if (storedCount === 0) return 'import';
  return canResume ? 'resume' : 'refresh';
}

function selectRunningMessage({ readSteps, totalSteps }: GameImportProgress): ImportMessage {
  if (totalSteps !== null) return 'months';
  return readSteps === 0 ? 'start' : 'pages';
}

function selectImportMessage(progress: GameImportProgress, storedCount: number): ImportMessage {
  if (progress.status === 'idle') return 'none';
  if (progress.status === 'running') return selectRunningMessage(progress);
  if (progress.status === 'imported') return storedCount > 0 ? 'imported' : 'nothing';
  return progress.status;
}

function selectImportShare({ status, readSteps, totalSteps }: GameImportProgress): number | null {
  if (status !== 'running' || totalSteps === null || totalSteps === 0) return null;
  return readSteps / totalSteps;
}

export interface ImportFormFacts {
  readonly progress: GameImportProgress;
  readonly storedCount: number;
  readonly typedName: string;
}

export interface ImportFormView {
  readonly action: ImportAction;
  readonly message: ImportMessage;
  readonly share: number | null;
  readonly isRunning: boolean;
  readonly isActionBlocked: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeImportForm(facts: ImportFormFacts): ImportFormView {
  const { progress, storedCount, typedName } = facts;
  const isRunning = progress.status === 'running';
  return {
    action: selectImportAction(progress, storedCount),
    message: selectImportMessage(progress, storedCount),
    share: selectImportShare(progress),
    isRunning,
    isActionBlocked: !isRunning && typedName.trim() === '',
  };
}
