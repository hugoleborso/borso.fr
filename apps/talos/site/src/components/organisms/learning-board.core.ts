import { isLearning, isProposalPending, type ProposalDecision } from '@domain/proposal.core';
import type { ParseKeys } from 'i18next';
import type { IconName } from '../atoms/Icon';

export const LEARNINGS_PATH = '/learnings';

export interface LearningShape {
  readonly slug: string;
  readonly status: string;
  readonly category: string;
  readonly createdOn: string;
  readonly expiresOn?: string;
}

function compareNewestFirst(left: LearningShape, right: LearningShape): number {
  return right.createdOn.localeCompare(left.createdOn) || right.slug.localeCompare(left.slug);
}

// @FollowsBlueprint core-view-projection
export function partitionLearnings<Learning extends LearningShape>(
  proposals: readonly Learning[],
  today: string,
): { pending: Learning[]; decided: Learning[] } {
  const learnings = proposals.filter(isLearning);
  const isPending = (learning: Learning): boolean => isProposalPending(learning, today);
  return {
    pending: learnings.filter(isPending).toSorted(compareNewestFirst),
    decided: learnings.filter((learning) => !isPending(learning)).toSorted(compareNewestFirst),
  };
}

export interface DestinationLook {
  readonly labelKey: ParseKeys;
  readonly colorVariable: string;
}

const CHANGED_FILE_PATTERN = /^\+\+\+ b\/(\S+)/m;
const SKILL_FOLDER_PATTERN = /^skills\/([^/]+)\//;

const EFFECT_KEY: Readonly<Record<string, ParseKeys>> = {
  controle: 'learnings.effect.check',
  skill: 'learnings.effect.skill',
  regle: 'learnings.effect.rule',
  exemple: 'learnings.effect.example',
};

export interface LearningEffect {
  readonly key: ParseKeys;
  readonly target: string;
}

export function selectLearningEffect(learning: {
  readonly destination: string;
  readonly diff: string;
}): LearningEffect | null {
  if (learning.destination === 'sans-suite') return { key: 'learnings.effect.none', target: '' };
  const file = CHANGED_FILE_PATTERN.exec(learning.diff)?.[1];
  if (file === undefined) return null;
  const skill = SKILL_FOLDER_PATTERN.exec(file)?.[1];
  if (learning.destination === 'skill' && skill !== undefined) {
    return { key: 'learnings.effect.skill', target: skill };
  }
  return { key: EFFECT_KEY[learning.destination] ?? 'learnings.effect.other', target: file };
}

const DESTINATION_LOOK: Readonly<Record<string, DestinationLook>> = {
  controle: { labelKey: 'learnings.destination.check', colorVariable: '--color-danger' },
  skill: { labelKey: 'learnings.destination.skill', colorVariable: '--color-info' },
  regle: { labelKey: 'learnings.destination.rule', colorVariable: '--color-warning' },
  exemple: { labelKey: 'learnings.destination.example', colorVariable: '--color-patina' },
  'sans-suite': { labelKey: 'learnings.destination.none', colorVariable: '--color-ink-faint' },
};

const UNKNOWN_DESTINATION_LOOK: DestinationLook = {
  labelKey: 'learnings.destination.other',
  colorVariable: '--color-line-strong',
};

export function selectDestinationLook(destination: string): DestinationLook {
  return DESTINATION_LOOK[destination] ?? UNKNOWN_DESTINATION_LOOK;
}

export const LEARNING_SHEET_ACTIONS: readonly {
  readonly decision: ProposalDecision;
  readonly labelKey: ParseKeys;
  readonly icon: IconName;
}[] = [
  { decision: 'acceptee', labelKey: 'proposals.accept', icon: 'check' },
  { decision: 'refusee', labelKey: 'proposals.refuse', icon: 'close' },
];
