import { useTranslation } from 'react-i18next';
import { PromptLine } from '@/components/atoms/PromptLine';
import { readAnswerMoveFacts, selectOpponentNotation } from '@/decks/card.core';
import { formatNotation } from '@/decks/move-notation.utils';
import type { ReviewStatus } from '@/review/review-machine.utils';
import type { Side } from '@/state/persistedState.utils';
import type { CardBodyProps } from './card-body.types';
import { describeMoveInWords } from './move-words.utils';
import { selectReviewPrompt } from './review-prompt.core';

const STATUS_KEY_BY_STATUS = {
  'opponent-moving': 'cards.trap.status.opponent-moving',
  'your-move': 'cards.trap.status.your-move',
  recalled: 'cards.trap.status.recalled',
  missed: 'cards.trap.status.missed',
} as const satisfies Record<ReviewStatus, string>;

const SIDE_KEY_BY_SIDE = {
  white: 'review.side.white',
  black: 'review.side.black',
} as const satisfies Record<Side, string>;

// @FollowsBlueprint molecule-presentational
export function TrapCardBody({ reviewCard, status, fen }: CardBodyProps) {
  const { t, i18n } = useTranslation();
  const { opponentMove } = reviewCard;
  if (opponentMove === null) return null;
  const bookMoveNotation = formatNotation(reviewCard.bookMoveNotation, i18n.language);
  const statusText = t(STATUS_KEY_BY_STATUS[status], { moves: bookMoveNotation });
  const playedNotation = selectOpponentNotation(reviewCard, fen);
  const opponentPlayedText =
    playedNotation === null
      ? ''
      : t('cards.trap.opponent-played', {
          side: t(SIDE_KEY_BY_SIDE[opponentMove.side]),
          move: formatNotation(playedNotation, i18n.language),
        });
  const prompt = selectReviewPrompt(status, {
    question: statusText,
    context: opponentPlayedText,
    notation: bookMoveNotation,
    words: describeMoveInWords(t, readAnswerMoveFacts(reviewCard)),
    outcome: statusText,
  });
  return (
    <div role="status" aria-live="polite">
      <PromptLine lead={prompt.lead} detail={prompt.detail} leadFont={prompt.leadFont} />
      <p className="sr-only">{prompt.spoken}</p>
    </div>
  );
}
