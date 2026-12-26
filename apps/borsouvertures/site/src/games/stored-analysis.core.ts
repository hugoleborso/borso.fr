import { z } from 'zod';
import type { GameAnalysis } from './played-game.types';

const uciSchema = z.string().regex(/^[a-h][1-8][a-h][1-8][bnqr]?$/);
const FULL_PERCENT = 100;
const percentSchema = z.number().min(0).max(FULL_PERCENT);

const gradeSchema = z.enum([
  'miss',
  'blunder',
  'mistake',
  'inaccuracy',
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
]);

const analysisSchema = z.object({
  id: z.string(),
  analysedAt: z.iso.datetime(),
  blunders: z.array(
    z.object({
      kind: z.enum(['blunder', 'miss']).default('blunder'),
      ply: z.int().min(0),
      fen: z.string(),
      playedUci: uciSchema,
      bestUci: uciSchema,
      acceptedUci: z.array(uciSchema),
      winningPercentBefore: percentSchema,
      winningPercentAfter: percentSchema,
    }),
  ),
  grades: z.array(z.object({ grade: gradeSchema, loss: percentSchema })).optional(),
});

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function listValidAnalyses(values: readonly unknown[]): GameAnalysis[] {
  return values
    .map((value) => analysisSchema.safeParse(value))
    .filter((analysis) => analysis.success)
    .map((analysis) => analysis.data);
}
