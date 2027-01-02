import type { CompetitionRefusalCode } from '@domain/competition-refusal-codes.types';
import { ApiError } from './api-failure.core';
import { UnreadablePhotoError } from './photo-size.core';

type RefusalLabelKey =
  | `refusal.${CompetitionRefusalCode}`
  | 'refusal.photo-unreadable'
  | 'refusal.unexpected-failure'
  | 'refusal.unreachable';

const LABEL_KEY_BY_CODE: {
  readonly [Code in CompetitionRefusalCode]: `refusal.${Code}`;
} = {
  'value-out-of-range': 'refusal.value-out-of-range',
  'session-required': 'refusal.session-required',
  'sign-in-refused': 'refusal.sign-in-refused',
  'too-many-attempts': 'refusal.too-many-attempts',
  'pseudo-taken': 'refusal.pseudo-taken',
  'admin-required': 'refusal.admin-required',
  'competition-not-started': 'refusal.competition-not-started',
  'competition-over': 'refusal.competition-over',
  'goal-locked': 'refusal.goal-locked',
  'task-not-found': 'refusal.task-not-found',
  'task-not-owned': 'refusal.task-not-owned',
  'task-title-ambiguous': 'refusal.task-title-ambiguous',
  'task-not-adopted': 'refusal.task-not-adopted',
  'vote-closed': 'refusal.vote-closed',
  'limit-reached': 'refusal.limit-reached',
  'task-limit-changed': 'refusal.task-limit-changed',
  'success-not-found': 'refusal.success-not-found',
  'success-already-refused': 'refusal.success-already-refused',
  'photo-not-found': 'refusal.photo-not-found',
  'photo-not-owned': 'refusal.photo-not-owned',
  'proof-private': 'refusal.proof-private',
  'member-not-found': 'refusal.member-not-found',
  'own-admin-rights': 'refusal.own-admin-rights',
  'first-admin-protected': 'refusal.first-admin-protected',
  'board-not-found': 'refusal.board-not-found',
  'board-published': 'refusal.board-published',
  'board-version-decided': 'refusal.board-version-decided',
  'authorization-request-invalid': 'refusal.authorization-request-invalid',
  'assistant-grant-not-found': 'refusal.assistant-grant-not-found',
};

const LABEL_KEYS: ReadonlyMap<string, RefusalLabelKey> = new Map(Object.entries(LABEL_KEY_BY_CODE));

// @FollowsBlueprint core-error-to-key
export function selectRefusalLabelKey(failure: unknown): RefusalLabelKey {
  if (failure instanceof ApiError) {
    return LABEL_KEYS.get(failure.code) ?? 'refusal.unexpected-failure';
  }
  if (failure instanceof UnreadablePhotoError) return 'refusal.photo-unreadable';
  return failure instanceof TypeError ? 'refusal.unreachable' : 'refusal.unexpected-failure';
}
