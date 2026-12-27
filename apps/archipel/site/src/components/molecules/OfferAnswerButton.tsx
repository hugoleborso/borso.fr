import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { CounterTerms } from '@site/components/molecules/CounterTerms';
import type { OfferAnswerState } from '@site/lib/game-hand.core';
import type { AnswerMark } from '@site/lib/game-screen.core';
import { fitFontInTwoLines } from '@site/lib/text-room.utils';
import type { SeatPaint } from '@site/styles/player-colours.utils';

interface OfferAnswerButtonProps {
  readonly answer: OfferAnswerState;
  readonly name: string;
  readonly paint: SeatPaint | null;
  readonly label: string;
  readonly onPress: () => void;
}

const LEAST_NAME_SIZE = '11px';
const MOST_NAME_SIZE = '14px';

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
      className="pressable rounded-tile shadow-button bg-panel-face row-span-2 mb-1 grid min-w-0 grid-rows-subgrid overflow-hidden off-face"
    >
      <span
        className="flex min-h-9 items-center px-1.5 py-1 cramped:min-h-6 narrow:cramped:py-0.5"
        style={{ backgroundColor: paint?.body, color: paint?.ink }}
        data-answer-band
      >
        <span className="@container min-w-0 flex-1">
          <span
            className="block text-center leading-[1.15] wrap-anywhere"
            style={{
              fontSize: `max(${LEAST_NAME_SIZE}, ${fitFontInTwoLines(name, MOST_NAME_SIZE)})`,
            }}
            data-answer-name
          >
            {name}
          </span>
        </span>
      </span>
      <span className="flex items-center justify-center gap-1 py-0.5 text-sm cramped:min-h-8 cramped-twice:min-h-5 cramped:flex-col cramped:gap-0.5 cramped:py-1 narrow:cramped:min-h-5.5 narrow:cramped:py-px">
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
