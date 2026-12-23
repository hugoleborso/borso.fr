import type { HandCardCounts } from '@domain/board/board.types';
import type { TradeOffer } from '@domain/game-state.types';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { IconButton } from '@site/components/molecules/IconButton';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import type { OfferParty } from '@site/components/organisms/GameDock';
import { selectCardLabelKey } from '@site/lib/game-labels.core';
import { listTrayCards } from '@site/lib/trade-draft.core';
import { HAND_CARDS } from '@domain/rules/hand.core';
import { shortenNickname } from '@site/lib/nickname.utils';
import { useTranslation } from 'react-i18next';

interface RushOfferBarProps {
  readonly offer: TradeOffer;
  readonly offerCount: number;
  readonly proposer: OfferParty | null;
  readonly isSending: boolean;
  readonly canAccept: boolean;
  readonly onAnswer: (kind: 'accept' | 'refuse') => void;
}

function OfferCards({ cards }: { readonly cards: HandCardCounts }) {
  const { t } = useTranslation('game');
  return (
    <>
      {listTrayCards(cards, false, HAND_CARDS).map(({ card, count }) => (
        <span key={card} className="w-8 shrink-0">
          <ResourceCard
            card={card}
            size="small"
            label={t(selectCardLabelKey(card))}
            count={count}
          />
        </span>
      ))}
    </>
  );
}

// @FollowsBlueprint organism-presentational
export function RushOfferBar({
  offer,
  offerCount,
  proposer,
  isSending,
  canAccept,
  onAnswer,
}: RushOfferBarProps) {
  const { t } = useTranslation('rush');
  const { t: translateGame } = useTranslation('game');
  const hasManyOffers = offerCount > 1;
  return (
    <div
      className="bg-parchment-light rounded-panel shadow-tile flex min-h-14 shrink-0 items-center gap-1.5 border-l-8 px-2"
      style={{
        borderLeftColor: proposer?.body ?? 'var(--color-parchment-edge)',
      }}
      role="group"
      aria-label={t('offer.label', { name: proposer?.name ?? '' })}
      data-testid="rush-offer"
    >
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-1.5 gap-y-1 py-1">
        <span
          className="shrink-0 rounded-chip px-1.5 text-xs font-semibold whitespace-nowrap"
          style={{ backgroundColor: proposer?.body, color: proposer?.ink }}
        >
          {shortenNickname(proposer?.name ?? '')}
        </span>
        <span className="flex min-w-0 flex-wrap items-center justify-center gap-x-1.5 gap-y-2 pb-1">
          <GameIcon concept="action.take-cards" size={16} className="text-yes shrink-0" />
          <OfferCards cards={offer.give} />
          <GameIcon concept="action.offer-trade" size={16} className="text-ink-soft shrink-0" />
          <OfferCards cards={offer.receive} />
        </span>
      </span>
      <IconButton
        concept="marker.refuse"
        label={translateGame('trade.refuse')}
        tone="stop"
        size="round"
        isDisabled={isSending}
        onPress={() => onAnswer('refuse')}
      />
      <span className="relative">
        <IconButton
          concept="marker.accept"
          label={translateGame('trade.accept')}
          tone="go"
          size="round"
          isDisabled={isSending || !canAccept}
          onPress={() => onAnswer('accept')}
        />
        {hasManyOffers ? (
          <span className="absolute -top-1 -right-1">
            <CountBadge value={offerCount} />
          </span>
        ) : null}
      </span>
    </div>
  );
}
