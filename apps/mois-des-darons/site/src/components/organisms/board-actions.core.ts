import { isBoardComplete } from '@domain/board-layout.core';
import type { BoardContent } from '@domain/board.types';
import type { CompetitionPhase } from '@domain/competition.types';
import { hashKey } from '@tanstack/react-query';
import type { OpenedBoard } from './board-faces.core';

export type ProposalStep = 'nameless' | 'empty' | 'ready' | 'nothing-new';

function isSameContent(left: BoardContent, right: BoardContent): boolean {
  return hashKey([left.name.trim(), left.components]) === hashKey([right.name, right.components]);
}

// @FollowsBlueprint core-view-intent
export function selectProposalStep(
  content: BoardContent,
  { waiting, published }: Pick<OpenedBoard, 'waiting' | 'published'>,
): ProposalStep {
  if (content.name.trim() === '') return 'nameless';
  if (!isBoardComplete(content)) return 'empty';
  const lastSent = waiting?.content ?? published;
  const isAlreadySent = lastSent !== null && isSameContent(content, lastSent);
  return isAlreadySent ? 'nothing-new' : 'ready';
}

// @FollowsBlueprint core-decision
export function selectProposalRefusal(
  step: ProposalStep,
): 'boards.name-missing' | 'boards.component-missing' | null {
  if (step === 'nameless') return 'boards.name-missing';
  return step === 'empty' ? 'boards.component-missing' : null;
}

export function canDeleteBoard({ published }: Pick<OpenedBoard, 'published'>): boolean {
  return published === null;
}

interface DecisionReader {
  readonly isAdmin: boolean;
  readonly phase: CompetitionPhase;
}

export function findVersionToDecide(
  { version, waiting }: Pick<OpenedBoard, 'version' | 'waiting'>,
  { isAdmin, phase }: DecisionReader,
): string | null {
  const canDecide = isAdmin && phase !== 'over' && version === 'waiting';
  return canDecide && waiting !== null ? waiting.versionId : null;
}
