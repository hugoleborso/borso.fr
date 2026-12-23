import type { TradeTerms } from '@domain/rules/trade.core';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { MiniCards } from '@site/components/molecules/MiniCards';

interface TermsLineProps {
  readonly terms: TradeTerms;
  readonly label: string;
}

// @FollowsBlueprint molecule-presentational
export function TermsLine({ terms, label }: TermsLineProps) {
  return (
    <span
      role="img"
      aria-label={label}
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
      data-testid="terms-line"
    >
      <GameIcon concept="action.offer-trade" size={18} className="shrink-0" />
      <span className="inline-flex items-center gap-1">
        <GameIcon concept="action.take-cards" size={16} className="text-yes shrink-0" />
        <MiniCards cards={terms.receive} />
      </span>
      <span className="inline-flex items-center gap-1">
        <GameIcon concept="action.give-cards" size={16} className="text-no shrink-0" />
        <MiniCards cards={terms.give} />
      </span>
    </span>
  );
}
