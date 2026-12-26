import type { CardId } from '@domain/review-event.core';
import { recordProductEvent } from '@/observability/error-reporting.adapter';
import { linePassMachine } from './line-pass-machine.setup';
import type { PreparedLine } from './prepared-line.core';
import { reviewMachine } from './review-machine.setup';
import type { ReviewSessionStart } from './review-machine.utils';

interface LinesToPlay {
  lines: readonly PreparedLine[];
  cardIdsToStore: ReadonlySet<CardId>;
}

export function openLineSession(lines: LinesToPlay): void {
  recordProductEvent({ name: 'review_session_started' });
  linePassMachine.start({
    ...lines,
    onCompleted: () => {
      recordProductEvent({ name: 'review_session_completed' });
    },
  });
}

export function openReviewSession(lines: LinesToPlay, cards: ReviewSessionStart): void {
  recordProductEvent({ name: 'review_session_started' });
  linePassMachine.start({
    ...lines,
    onCompleted: () => {
      reviewMachine.start(cards);
    },
  });
}
