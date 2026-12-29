import type { TradeOffer } from '@domain/game-state.types';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { IconButton } from '@site/components/molecules/IconButton';
import { LogCards } from '@site/components/molecules/LogCards';
import { isOfferCrowded, type LogSeat } from '@site/lib/log-line.core';
import { SeatFace } from '@site/components/molecules/SeatFace';
import { listShownCards } from '@site/lib/log-entries.core';
import { useSpokenTerms } from '@site/lib/spoken-names.hook';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface RushOfferBarProps {
  readonly offer: TradeOffer;
  readonly offerCount: number;
  readonly proposer: LogSeat | null;
  readonly isSending: boolean;
  readonly canAccept: boolean;
  readonly onAnswer: (kind: 'accept' | 'refuse') => void;
}

const FACE_SIZE = 30;
const ARROW_SIZE = 18;
const MOST_LARGE_KINDS_A_SIDE = 2;
const CARDS_CLASS = 'flex min-w-min flex-wrap items-center gap-1';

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
  const spokenTerms = useSpokenTerms();
  const hasManyOffers = offerCount > 1;
  const [given, asked] = [listShownCards(offer.give), listShownCards(offer.receive)];
  const isCounted = isOfferCrowded([...given, ...asked]);
  const hasLongSide = Math.max(given.length, asked.length) > MOST_LARGE_KINDS_A_SIDE;
  const pictureClass = hasLongSide ? 'text-[min(1.625rem,14cqi)]' : 'type-26';
  const cardsClass = clsx(CARDS_CLASS, isCounted ? 'text-base' : pictureClass);
  return (
    <div
      className="on-panel bg-panel mt-auto flex min-h-14.5 short:min-h-13 w-full shrink-0 items-center gap-1.5 rounded-[18px] py-1.5 pr-2 pl-2.5 shadow-[0_8px_22px_rgb(6_30_45/0.35)] lg:w-82.5 lg:self-end [[data-testid=confirm-bar]~&]:mt-0 lg:[[data-testid=trade-tray]~&]:mt-0"
      role="group"
      aria-label={t('offer.label', {
        name: proposer?.name ?? '',
        ...spokenTerms({ give: offer.receive, receive: offer.give }),
      })}
      data-testid="rush-offer"
    >
      {proposer === null ? null : (
        <SeatFace colour={proposer.colour} isBot={proposer.isBot} size={FACE_SIZE} withBust />
      )}
      <span className="@container flex min-w-0 flex-1 items-center gap-1.5">
        <span className={cardsClass} data-offer-side="give">
          <LogCards cards={given} isSmall={isCounted} isCounted={isCounted} />
        </span>
        <GameIcon concept="ui.next" size={ARROW_SIZE} className="text-ink-soft shrink-0" />
        <span className={cardsClass} data-offer-side="receive">
          <LogCards cards={asked} isSmall={isCounted} isCounted={isCounted} />
        </span>
      </span>
      <IconButton
        concept="marker.refuse"
        label={translateGame('trade.refuse')}
        size="square"
        isDisabled={isSending}
        onPress={() => onAnswer('refuse')}
      />
      <span className="relative flex shrink-0">
        <IconButton
          concept="marker.accept"
          label={translateGame('trade.accept')}
          tone="go"
          size="square"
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
