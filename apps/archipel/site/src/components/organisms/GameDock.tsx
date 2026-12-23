import type { Action } from '@domain/action.types';
import type { HandCard } from '@domain/board/board.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { TradeOffer } from '@domain/game-state.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { IconButton } from '@site/components/molecules/IconButton';
import { LogLine, type LogSeat } from '@site/components/molecules/LogLine';
import { TermsLine } from '@site/components/molecules/TermsLine';
import { OwnOfferTray } from '@site/components/organisms/OwnOfferTray';
import { TradeTray } from '@site/components/organisms/TradeTray';
import type { DockMode } from '@site/lib/game-hand.core';
import type { LogEntry } from '@site/lib/log-entries.core';
import { shortenNickname } from '@site/lib/nickname.utils';
import { useSpokenTerms } from '@site/lib/spoken-names.hook';
import type { TradeDraft } from '@site/lib/trade-draft.core';
import { readAnswer, readSentAnswer } from '@site/lib/trade-answers.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

export interface OfferParty {
  readonly name: string;
  readonly body: string;
  readonly ink: string;
}

interface GameDockProps {
  readonly mode: DockMode;
  readonly pending: Action | null;
  readonly offer: TradeOffer | null;
  readonly own: SeatIndex | null;
  readonly proposer: OfferParty | null;
  readonly draft: TradeDraft;
  readonly latest: LogEntry | null;
  readonly shakeKey: number;
  readonly isSending: boolean;
  readonly canAccept: boolean;
  readonly seatOf: (seat: SeatIndex) => LogSeat | null;
  readonly sentenceOf: (entry: LogEntry) => string;
  readonly onCycleReceived: (card: HandCard) => void;
  readonly onDropGiven: (card: HandCard) => void;
  readonly onCancelPending: () => void;
  readonly onConfirmPending: () => void;
  readonly onAcceptOffer: () => void;
  readonly onRefuseOffer: () => void;
  readonly onOpenLog: () => void;
  readonly onOpenReactions: () => void;
  readonly offered: readonly HandCard[];
  readonly skip: Action | null;
  readonly onSkip: (action: Action) => void;
  readonly onCancelAim: (() => void) | null;
}

// @FollowsBlueprint organism-one-band-answering-the-moment
export function GameDock(props: GameDockProps) {
  const { t } = useTranslation('game');
  const spokenTerms = useSpokenTerms();
  const { mode, pending, offer, proposer, draft, latest } = props;
  const sent = readSentAnswer(readAnswer(offer, props.own));
  if (mode === 'confirm' && pending !== null) {
    return (
      <div
        className="bg-parchment-light shadow-tile flex min-h-16 shrink-0 items-center gap-2 rounded-full pr-2 pl-5"
        data-testid="confirm-bar"
      >
        <GameIcon concept={`action.${pending.type}`} size={30} />
        <span className="flex-1" />
        <IconButton
          concept="marker.refuse"
          label={t('cancel')}
          tone="stop"
          size="round"
          onPress={props.onCancelPending}
        />
        <IconButton
          concept="marker.accept"
          label={t('confirm')}
          tone="go"
          size="round"
          isDisabled={props.isSending}
          onPress={props.onConfirmPending}
        />
      </div>
    );
  }
  if (mode === 'own-offer' && offer !== null) {
    return <OwnOfferTray offer={offer} />;
  }
  if (mode === 'counter') {
    return (
      <TradeTray
        received={draft.receive}
        given={draft.give}
        onCycleReceived={props.onCycleReceived}
        onDropGiven={props.onDropGiven}
        accent={proposer?.body}
        offered={props.offered}
      />
    );
  }
  if (mode === 'incoming-offer' && offer !== null) {
    return (
      <TradeTray
        received={offer.give}
        given={offer.receive}
        accent={proposer?.body}
        sent={
          sent.counter === null ? null : (
            <span className="border-parchment-edge border-t pt-1.5" data-testid="sent-counter">
              <TermsLine
                terms={sent.counter}
                label={t('trade.counterSent', {
                  name: proposer?.name ?? '',
                  ...spokenTerms(sent.counter),
                })}
              />
            </span>
          )
        }
        party={
          <span
            className="ml-auto shrink-0 rounded-chip px-1.5 text-sm font-semibold whitespace-nowrap"
            style={{ backgroundColor: proposer?.body, color: proposer?.ink }}
            data-testid="offer-proposer"
          >
            {shortenNickname(proposer?.name ?? '')}
          </span>
        }
        aside={
          <div className="flex shrink-0 flex-col items-center gap-2">
            <span className={clsx('rounded-full', { 'ring-gold ring-4': sent.hasAccepted })}>
              <IconButton
                concept="marker.accept"
                label={t('trade.accept')}
                tone="go"
                size="round"
                isPressed={sent.hasAccepted}
                isDisabled={props.isSending || !props.canAccept}
                onPress={props.onAcceptOffer}
              />
            </span>
            <span className={clsx('rounded-full', { 'ring-gold ring-4': sent.hasRefused })}>
              <IconButton
                concept="marker.refuse"
                label={t('trade.refuse')}
                tone="stop"
                size="round"
                isPressed={sent.hasRefused}
                isDisabled={props.isSending}
                onPress={props.onRefuseOffer}
              />
            </span>
          </div>
        }
      />
    );
  }
  if (mode === 'draft') {
    return (
      <TradeTray
        received={draft.receive}
        given={draft.give}
        onCycleReceived={props.onCycleReceived}
        onDropGiven={props.onDropGiven}
        offered={props.offered}
      />
    );
  }
  const isRefusal = latest?.refusal != null;
  const { skip, onCancelAim } = props;
  return (
    <div className="flex shrink-0 gap-1">
      <button
        type="button"
        onClick={props.onOpenLog}
        aria-label={t('logStrip')}
        className={clsx(
          'pressable focus-ring bg-parchment-light rounded-3xl shadow-tile flex min-h-12 min-w-0 flex-1 items-center gap-2 px-3.5',
          { 'animate-shake': isRefusal },
        )}
        key={props.shakeKey}
      >
        <GameIcon concept="marker.log" size={20} className="text-ink-soft shrink-0" />
        {latest === null ? null : (
          <LogLine
            actor={latest.seat === null ? null : props.seatOf(latest.seat)}
            parts={latest.parts}
            seatOf={props.seatOf}
            sentence={props.sentenceOf(latest)}
            isRefusal={isRefusal}
            isCompact
          />
        )}
      </button>
      {skip === null ? null : (
        <IconButton
          concept="marker.refuse"
          label={t('board.skip')}
          tone="stop"
          size="round"
          isDisabled={props.isSending}
          onPress={() => props.onSkip(skip)}
        />
      )}
      {onCancelAim === null ? null : (
        <IconButton
          concept="marker.refuse"
          label={t('cancel')}
          tone="stop"
          size="round"
          onPress={onCancelAim}
        />
      )}
      <IconButton
        concept="marker.reaction"
        label={t('reaction.open')}
        size="round"
        onPress={props.onOpenReactions}
      />
    </div>
  );
}
