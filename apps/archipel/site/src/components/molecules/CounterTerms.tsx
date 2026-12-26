import type { HandCardCounts } from '@domain/board/board.types';
import type { TradeTerms } from '@domain/rules/trade.core';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { MiniCards } from '@site/components/molecules/MiniCards';
import { hasManyKinds, isDenseCounter, isLongCounter } from '@site/lib/trade-answers.core';
import { clsx } from 'clsx';

interface CounterTermsProps {
  readonly counter: TradeTerms;
}

interface CounterSideProps {
  readonly concept: 'action.take-cards' | 'action.give-cards';
  readonly tone: string;
  readonly cards: HandCardCounts;
  readonly isLong: boolean;
  readonly isDense: boolean;
}

const ARROW_SIZE = 12;

function CounterSide({ concept, tone, cards, isLong, isDense }: CounterSideProps) {
  const arrowClass = clsx(tone, 'shrink-0');
  return (
    <span
      className={clsx(
        isLong ? 'flex flex-wrap items-center gap-0.5' : 'contents',
        isDense ? 'dense:contents' : 'cramped:flex cramped:items-center cramped:gap-0.5',
      )}
    >
      <GameIcon
        concept={concept}
        size={ARROW_SIZE}
        className={clsx(arrowClass, isDense && 'dense:hidden')}
      />
      <MiniCards
        cards={cards}
        isInParentFlow={isLong}
        denseLead={
          isDense ? (
            <GameIcon
              concept={concept}
              size={ARROW_SIZE}
              className={clsx(arrowClass, 'hidden dense:block dense:size-2.5')}
            />
          ) : null
        }
      />
    </span>
  );
}

// @FollowsBlueprint molecule-presentational
export function CounterTerms({ counter }: CounterTermsProps) {
  const isLong = isLongCounter(counter);
  const isDense = isDenseCounter(counter);
  const layout = { isLong, isDense };
  return (
    <span
      className={clsx(
        isLong ? 'flex flex-col gap-0.5' : 'contents',
        isDense &&
          'dense:flex dense:flex-row dense:flex-wrap dense:items-center dense:gap-px dense:pl-px',
      )}
      data-kinds={hasManyKinds(counter) ? 'many' : undefined}
      data-testid={isLong ? 'long-counter' : undefined}
    >
      <CounterSide
        concept="action.take-cards"
        tone="text-yes"
        cards={counter.receive}
        {...layout}
      />
      <CounterSide concept="action.give-cards" tone="text-no" cards={counter.give} {...layout} />
    </span>
  );
}
