import type { HandCardCounts } from '@domain/board/board.types';
import type { TradeTerms } from '@domain/rules/trade.core';
import { useTranslation } from 'react-i18next';
import { selectCardLabelKey } from './game-labels.core';
import type { HeldAward } from './held-awards.core';
import { listShownCards } from './log-entries.core';

// @FollowsBlueprint hook-stateless-callback
export function useSpokenTerms(): (terms: TradeTerms) => { given: string; received: string } {
  const { t, i18n } = useTranslation('game');
  const list = new Intl.ListFormat(i18n.language);
  const nameCards = (cards: HandCardCounts) =>
    list.format(
      listShownCards(cards).map(({ card, count }) =>
        t('trade.cards', { count, card: t(selectCardLabelKey(card)) }),
      ),
    );
  return ({ give, receive }) => ({ given: nameCards(give), received: nameCards(receive) });
}

export function useSpokenAwards(): (label: string, awards: readonly HeldAward[]) => string {
  const { t } = useTranslation('game');
  return (label, awards) => [label, ...awards.map(({ nameKey }) => t(nameKey))].join(', ');
}
