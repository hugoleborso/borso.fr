import { readBlundersSourceRequest } from '@/games/blunder-source.setup';
import { loadBookOfAnalyses } from '@/games/replayable-analyses.setup';
import { reportTaggedError } from '@/observability/error-reporting.adapter';
import { readErrorTags } from '@/observability/error-reporting.core';
import { mergeTrainingSources } from './session-selection.core';
import type { Skill, TrainingSource } from './training-card.types';
import {
  readEndgameLessonsSourceRequest,
  readPatternsSourceRequest,
  readStrategySourceRequest,
  readWordsSourceRequest,
} from './content/content-sources.setup';
import {
  readEndgameProblemsSourceRequest,
  readReflexSourceRequest,
  readTacticsSourceRequest,
} from './puzzles/puzzle-sources.setup';
import { readOpeningsSourceRequest } from './openings/openings-source.setup';
import { readVisionSourceRequest } from './vision/vision-source.setup';

type TrainingSourceRequest = () => Promise<TrainingSource>;

export type TrainingSourceLoad =
  | { status: 'loaded'; source: TrainingSource }
  | { status: 'failed'; source: null };

async function readEndgamesSourceRequest(): Promise<TrainingSource> {
  return mergeTrainingSources(
    await Promise.all([readEndgameProblemsSourceRequest(), readEndgameLessonsSourceRequest()]),
  );
}

const SOURCE_REQUEST_BY_SKILL: Record<Skill, TrainingSourceRequest> = {
  tactics: readTacticsSourceRequest,
  endgames: readEndgamesSourceRequest,
  openings: readOpeningsSourceRequest,
  patterns: readPatternsSourceRequest,
  strategy: readStrategySourceRequest,
  words: readWordsSourceRequest,
  vision: readVisionSourceRequest,
  reflex: readReflexSourceRequest,
  blunders: () => readBlundersSourceRequest(null),
};

const SKILLS_READ_AGAIN_EACH_TIME: ReadonlySet<Skill> = new Set(['blunders']);

const pendingRequestBySkill = new Map<Skill, Promise<TrainingSource>>();

async function forgetFailedRequest(skill: Skill, request: Promise<TrainingSource>): Promise<void> {
  try {
    await request;
  } catch {
    pendingRequestBySkill.delete(skill);
  }
}

// @FollowsBlueprint route-suspense-resource
export function readTrainingSourceRequest(skill: Skill): Promise<TrainingSource> {
  const pending = pendingRequestBySkill.get(skill);
  if (pending !== undefined) return pending;
  const request = SOURCE_REQUEST_BY_SKILL[skill]();
  if (SKILLS_READ_AGAIN_EACH_TIME.has(skill)) return request;
  pendingRequestBySkill.set(skill, request);
  void forgetFailedRequest(skill, request);
  return request;
}

export async function readTrainingSourceLoad(skill: Skill): Promise<TrainingSourceLoad> {
  try {
    const [source] = await Promise.all([readTrainingSourceRequest(skill), loadBookOfAnalyses()]);
    return { status: 'loaded', source };
  } catch (error) {
    if (navigator.onLine) reportTaggedError(error, { ...readErrorTags(error), skill });
    return { status: 'failed', source: null };
  }
}
