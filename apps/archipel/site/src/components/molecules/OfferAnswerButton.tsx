import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { CounterTerms } from '@site/components/molecules/CounterTerms';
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
      className="pressable rounded-tile shadow-button bg-panel-face flex min-h-14 cramped-twice:min-h-11 min-w-0 flex-col overflow-hidden off-face"
    >
      <span
        className="truncate px-1.5 text-sm cramped:px-1 cramped:text-xs"
        style={{ backgroundColor: paint?.body, color: paint?.ink }}
      >
        {shortenNickname(name)}
      </span>
      <span className="flex flex-1 items-center justify-center gap-1 py-0.5 text-sm cramped:flex-col cramped:gap-0.5 cramped:pt-0 cramped:pb-1">
        {answer.counter === null ? (
          <GameIcon
            concept={MARK_ICON[answer.mark]}
            size={20}
            className={MARK_CLASS[answer.mark]}
          />
        ) : (
          <CounterTerms counter={answer.counter} />
        )}
      </span>
    </button>
  );
}
