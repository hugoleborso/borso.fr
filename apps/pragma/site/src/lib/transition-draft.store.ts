/** @Feature transitions */

import { createSheetDraftStore } from './sheet-draft.store';
import { buildTransitionDraftKey } from './transition-draft.utils';

export interface CommentSeen {
  readonly comment: string | null;
}

export interface TransitionText {
  readonly text: string;
  readonly seen: CommentSeen | null;
}

const useTransitionTextDraft = createSheetDraftStore<TransitionText>();

export interface TransitionDraft {
  readonly kept: TransitionText | null;
  readonly type: (text: string, shown: CommentSeen) => void;
  readonly keepSent: (text: string, comment: string) => TransitionText;
  readonly forgetSent: (sent: TransitionText) => void;
  readonly noteRefused: (text: string) => void;
}

// @FollowsBlueprint hook-external-store
export function useTransitionDraft(songAId: string, songBId: string): TransitionDraft {
  const { draft, keep, revise, settle } = useTransitionTextDraft(
    buildTransitionDraftKey(songAId, songBId),
  );
  return {
    kept: draft,
    type: (text, shown) => revise((kept) => ({ text, seen: kept === null ? shown : kept.seen })),
    keepSent: (text, comment) => {
      const sent = { text, seen: { comment } };
      keep(sent);
      return sent;
    },
    forgetSent: (sent) => settle(sent, sent),
    noteRefused: (text) => revise((kept) => ({ text: kept?.text ?? text, seen: null })),
  };
}
