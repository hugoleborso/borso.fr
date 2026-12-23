import type { TradeTerms } from '@domain/rules/trade.core';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { MiniCards } from '@site/components/molecules/MiniCards';
import { isLongCounter } from '@site/lib/trade-answers.core';

interface CounterTermsProps {
  readonly counter: TradeTerms;
}

// @FollowsBlueprint molecule-presentational
export function CounterTerms({ counter }: CounterTermsProps) {
  const isLong = isLongCounter(counter);
  const exchange = <GameIcon concept="action.trade-with-bank" size={14} className="shrink-0" />;
  if (isLong) {
    return (
      <span className="flex flex-col gap-0.5" data-testid="long-counter">
        <span className="flex flex-wrap items-center gap-0.5">
          <MiniCards cards={counter.give} isInParentFlow />
          {exchange}
        </span>
        <span className="flex flex-wrap items-center gap-0.5">
          <MiniCards cards={counter.receive} isInParentFlow />
        </span>
      </span>
    );
  }
  return (
    <>
      <MiniCards cards={counter.give} />
      {exchange}
      <MiniCards cards={counter.receive} />
    </>
  );
}
