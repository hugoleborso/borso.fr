/** @Feature setlists */

import { useState } from 'react';
import { didCopyTextToClipboard } from './clipboard.adapter';

const COPY_FEEDBACK_MS = 2000;

export type CopyFeedback = 'copied' | 'failed' | null;

export interface CopyText {
  readonly feedback: CopyFeedback;
  readonly copy: (text: string) => void;
}

// @FollowsBlueprint hook-timer-owned-by-handlers
export function useCopyText(): CopyText {
  const [feedback, setFeedback] = useState<CopyFeedback>(null);
  const copyAndTell = async (text: string): Promise<void> => {
    const isCopied = await didCopyTextToClipboard(text);
    setFeedback(isCopied ? 'copied' : 'failed');
    window.setTimeout(() => setFeedback(null), COPY_FEEDBACK_MS);
  };
  return { feedback, copy: (text) => void copyAndTell(text) };
}
