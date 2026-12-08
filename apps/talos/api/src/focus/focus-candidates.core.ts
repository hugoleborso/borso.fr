import { focusItemSchema } from '@domain/focus.core';
import { z } from 'zod';
import { parseJsonOrNull } from '../helpers/json/json.core';

export interface FocusCandidate {
  readonly title: string;
  readonly why: string | null;
  readonly horizon: string | null;
  readonly topic: string | null;
}

export interface FocusCandidates {
  readonly generatedAt: string | null;
  readonly candidates: readonly FocusCandidate[];
}

const GENERATED_AT_FIELD = 'genere';
const CANDIDATES_FIELD = 'candidats';
const TOPIC_FIELD = 'sujet';

const candidatesFileSchema = z.object({
  [GENERATED_AT_FIELD]: z.string().min(1).nullable().catch(null),
  [CANDIDATES_FIELD]: z.array(z.unknown()),
});

const candidateSchema = z.object({
  title: focusItemSchema.shape.title,
  why: focusItemSchema.shape.why.unwrap().nullable().catch(null),
  horizon: focusItemSchema.shape.horizon.unwrap().nullable().catch(null),
  [TOPIC_FIELD]: focusItemSchema.shape.topic.unwrap().nullable().catch(null),
});

const NO_CANDIDATES: FocusCandidates = { generatedAt: null, candidates: [] };

function readCandidate(entry: unknown): FocusCandidate | null {
  const candidate = candidateSchema.safeParse(entry);
  if (!candidate.success) return null;
  return {
    title: candidate.data.title,
    why: candidate.data.why,
    horizon: candidate.data.horizon,
    topic: candidate.data[TOPIC_FIELD],
  };
}

// @FollowsBlueprint core-parse-untrusted
export function parseFocusCandidates(raw: string | null): FocusCandidates {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a missing state parses to null and fails the schema below exactly like this early answer.
  if (raw === null) return NO_CANDIDATES;
  const candidatesFile = candidatesFileSchema.safeParse(parseJsonOrNull(raw));
  if (!candidatesFile.success) return NO_CANDIDATES;
  return {
    generatedAt: candidatesFile.data[GENERATED_AT_FIELD],
    candidates: candidatesFile.data[CANDIDATES_FIELD]
      .map((entry) => readCandidate(entry))
      .filter((candidate) => candidate !== null),
  };
}
