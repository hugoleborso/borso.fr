import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import type { OfferAnswerState } from '@site/lib/game-hand.core';
import type { AnswerMark } from '@site/lib/game-screen.core';
import { shortenNickname } from '@site/lib/nickname.utils';
import type { SeatPaint } from '@site/styles/player-colours.utils';

interface OfferAnswerButtonProps {
  readonly answer: OfferAnswerState;
  readonly name: string;
  readonly paint: SeatPaint | null;
  readonly label: string;
  readonly onPress: () => void;
}

const MARK_ICON: Readonly<Record<AnswerMark, IconConcept>> = {
  accept: 'marker.accept',
  refuse: 'marker.refuse',
  counter: 'action.offer-trade',
  waiting: 'ui.waiting',
};

const MARK_CLASS: Readonly<Record<AnswerMark, string>> = {
  accept: 'text-yes',
  refuse: 'text-no',
  counter: 'text-ink',
  waiting: 'text-ink-soft',
};

// @FollowsBlueprint molecule-presentational
export function OfferAnswerButton({ answer, name, paint, label, onPress }: OfferAnswerButtonProps) {
  return (
    <button
      type="button"
      disabled={!answer.canConfirm}
      aria-label={label}
      onClick={onPress}
      data-answer={answer.mark}
      className="pressable rounded-panel shadow-button bg-parchment flex min-h-14 min-w-0 flex-col overflow-hidden disabled:opacity-50"
    >
      <span
        className="truncate px-1 text-sm"
        style={{ backgroundColor: paint?.body, color: paint?.ink }}
      >
        {shortenNickname(name)}
      </span>
      <span className="flex flex-1 items-center justify-center gap-1 text-sm">
        <GameIcon concept={MARK_ICON[answer.mark]} size={20} className={MARK_CLASS[answer.mark]} />
        {answer.countered === null ? null : (
          <span>{`${answer.countered.received}⇄${answer.countered.given}`}</span>
        )}
      </span>
    </button>
  );
}
