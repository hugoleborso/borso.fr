import { useTimedOffer } from '../components/molecules/timed-offer.hook';
import { didCopyTextToClipboard } from './clipboard.adapter';

const COPY_FEEDBACK_MS = 2000;

export type CopyFeedback = 'copied' | 'failed' | null;

export interface CopyText {
  readonly feedback: CopyFeedback;
  readonly copy: (text: string | null) => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useCopyText(): CopyText {
  const feedback = useTimedOffer<'copied' | 'failed'>(COPY_FEEDBACK_MS);
  const copyAndTell = async (text: string | null): Promise<void> => {
    const isCopied = text !== null && (await didCopyTextToClipboard(text));
    feedback.present(isCopied ? 'copied' : 'failed');
  };
  return { feedback: feedback.offered, copy: (text) => void copyAndTell(text) };
}
