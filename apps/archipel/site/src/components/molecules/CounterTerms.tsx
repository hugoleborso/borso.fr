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
  const taken = <GameIcon concept="action.take-cards" size={12} className="text-yes shrink-0" />;
  const given = <GameIcon concept="action.give-cards" size={12} className="text-no shrink-0" />;
  if (isLong) {
    return (
      <span className="flex flex-col gap-0.5" data-testid="long-counter">
        <span className="flex flex-wrap items-center gap-0.5">
          {taken}
          <MiniCards cards={counter.receive} isInParentFlow />
        </span>
        <span className="flex flex-wrap items-center gap-0.5">
          {given}
          <MiniCards cards={counter.give} isInParentFlow />
        </span>
      </span>
    );
  }
  return (
    <>
      {taken}
      <MiniCards cards={counter.receive} />
      {given}
      <MiniCards cards={counter.give} />
    </>
  );
}
