import {
  type DraftStatusChange,
  isDraftReady,
  READY_DRAFT_STATUS,
} from '@domain/draft-status.core';
import type { ProposalDecision } from '@domain/proposal.core';
import type { TranslatableToast } from '../toast.core';
import type { TodoPatch } from './cache-updates.core';

export const TODO_ADDED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.todo-added',
};
export const TODO_DELETED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.todo-deleted',
};
export const TODO_RESTORED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.todo-restored',
};
export const PASSKEY_ADDED_TOAST: TranslatableToast = {
  tone: 'success',
  messageKey: 'toast.passkey-added',
};
export const PASSKEY_REMOVED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.passkey-removed',
};
export const ASSISTANT_REVOKED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.assistant-revoked',
};
export const PUSH_ENABLED_TOAST: TranslatableToast = {
  tone: 'success',
  messageKey: 'toast.push-enabled',
};
export const DECISION_CANCELLED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.proposal-decision-cancelled',
};
export const PUSH_DISABLED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.push-disabled',
};
export const DRAFT_DELETED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.draft-deleted',
};
export const COMMITMENT_DELETED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.commitment-deleted',
};
export const FOCUS_SAVED_TOAST: TranslatableToast = {
  tone: 'success',
  messageKey: 'toast.focus-saved',
};
export const COPIED_TOAST: TranslatableToast = { tone: 'neutral', messageKey: 'toast.copied' };
export const PROMPT_COPIED_TOAST: TranslatableToast = {
  tone: 'neutral',
  messageKey: 'toast.prompt-copied',
};
export const COPY_FAILED_TOAST: TranslatableToast = {
  tone: 'danger',
  messageKey: 'toast.copy-failed',
};

const DRAFT_STATUS_TOAST: Readonly<Record<DraftStatusChange, TranslatableToast>> = {
  envoye: { tone: 'success', messageKey: 'toast.draft-sent' },
  abandonne: { tone: 'neutral', messageKey: 'toast.draft-abandoned' },
  pret: { tone: 'neutral', messageKey: 'toast.draft-restored' },
};

const DECISION_TOAST: Readonly<Record<ProposalDecision, TranslatableToast>> = {
  acceptee: { tone: 'success', messageKey: 'toast.proposal-accepted' },
  refusee: { tone: 'neutral', messageKey: 'toast.proposal-refused' },
};

// @FollowsBlueprint core-view-intent
export function selectDecisionToast(
  decision: ProposalDecision,
  proposalTitle: string,
): TranslatableToast {
  return { ...DECISION_TOAST[decision], values: { title: proposalTitle } };
}

export function selectTodoUpdateToast(patch: TodoPatch): TranslatableToast {
  if (patch.done === true) return { tone: 'neutral', messageKey: 'toast.todo-done' };
  if (patch.done === false) return { tone: 'neutral', messageKey: 'toast.todo-reopened' };
  return { tone: 'neutral', messageKey: 'toast.todo-saved' };
}

export function selectPushTestToast(delivered: number): TranslatableToast {
  return delivered > 0
    ? { tone: 'success', messageKey: 'toast.push-test-sent' }
    : { tone: 'info', messageKey: 'toast.push-test-none' };
}

export function selectTodoReversal(
  update: { readonly id: string } & TodoPatch,
): { readonly id: string; readonly done: boolean } | null {
  if (update.done === undefined) return null;
  return { id: update.id, done: !update.done };
}

export function selectDraftStatusToast(target: DraftStatusChange): TranslatableToast {
  return DRAFT_STATUS_TOAST[target];
}

export function selectDraftReversal(target: DraftStatusChange): DraftStatusChange | null {
  return isDraftReady(target) ? null : READY_DRAFT_STATUS;
}
