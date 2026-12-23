import type { TradeOffer } from '@domain/game-state.types';
import { TermsLine } from '@site/components/molecules/TermsLine';
import { TradeTray } from '@site/components/organisms/TradeTray';
import { useSpokenTerms } from '@site/lib/spoken-names.hook';
import { hasCounter } from '@site/lib/trade-answers.core';
import { useTranslation } from 'react-i18next';

interface OwnOfferTrayProps {
  readonly offer: TradeOffer;
}

// @FollowsBlueprint organism-presentational
export function OwnOfferTray({ offer }: OwnOfferTrayProps) {
  const { t } = useTranslation('game');
  const spokenTerms = useSpokenTerms();
  const isCountered = hasCounter(offer);
  if (!isCountered) return <TradeTray received={offer.receive} given={offer.give} />;
  return (
    <div
      className="bg-parchment-light rounded-panel shadow-panel flex shrink-0 px-2 py-1.5"
      data-testid="own-terms"
    >
      <TermsLine terms={offer} label={t('trade.ownOffer', spokenTerms(offer))} />
    </div>
  );
}
