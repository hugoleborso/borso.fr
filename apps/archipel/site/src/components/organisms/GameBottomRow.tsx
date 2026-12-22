import type { SeatIndex } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PointsCoin } from '@site/components/atoms/PointsCoin';
import { TableButton } from '@site/components/atoms/TableButton';
import { BuildTile } from '@site/components/molecules/BuildTile';
import { HeldAwardIcons } from '@site/components/molecules/HeldAwardIcons';
import { IconButton } from '@site/components/molecules/IconButton';
import { OfferAnswerButton } from '@site/components/molecules/OfferAnswerButton';
import { selectBuildLabelKey } from '@site/lib/game-labels.core';
import type { BuildChoice, BuildTileState } from '@site/lib/build-choices.core';
import { isPlanChoice } from '@site/lib/planned-builds.core';
import {
  type BottomMode,
  type OfferAnswerState,
  selectSetupStepState,
} from '@site/lib/game-hand.core';
import { SETUP_STEPS } from '@site/lib/game-screen.core';
import { type AwardHolder, listHeldAwards } from '@site/lib/held-awards.core';
import { useSpokenAwards, useSpokenTerms } from '@site/lib/spoken-names.hook';
import { useEscapeKey } from '@site/lib/escape-key.hook';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface GameBottomRowProps {
  readonly mode: BottomMode;
  readonly answers: readonly OfferAnswerState[];
  readonly buildTiles: readonly BuildTileState[];
  readonly chosenBuild: BuildChoice | null;
  readonly isPlanning: boolean;
  readonly setupStep: number;
  readonly ownPoints: number;
  readonly ownCards: number;
  readonly ownPaint: SeatPaint | null;
  readonly ownPanel: AwardHolder | null;
  readonly canSendCounter: boolean;
  readonly canTradeWithBank: boolean;
  readonly bankRate: number | null;
  readonly canSendOffer: boolean;
  readonly nameOf: (seat: SeatIndex) => string;
  readonly paintOf: (seat: SeatIndex) => SeatPaint | null;
  readonly onWithdraw: () => void;
  readonly onConfirmWith: (seat: SeatIndex) => void;
  readonly onCancelDraft: () => void;
  readonly onSendCounter: () => void;
  readonly onTradeWithBank: () => void;
  readonly onSendOffer: () => void;
  readonly onChooseBuild: (tile: BuildTileState) => void;
  readonly onOpenOwnSeat: () => void;
}

const SETUP_STEP_CLASS = {
  done: 'bg-parchment/60 opacity-40',
  current: 'bg-parchment-light border-gold border-2',
  next: 'bg-parchment/60',
} as const;

const CLASSIC_TILE_COUNT = 4;

const MOST_ANSWERS_PER_ROW = 3;

// @FollowsBlueprint organism-one-band-answering-the-moment
export function GameBottomRow(props: GameBottomRowProps) {
  const { t } = useTranslation('game');
  const spokenTerms = useSpokenTerms();
  const withAwards = useSpokenAwards();
  const { mode } = props;
  const isDraftOpen = mode === 'draft' || mode === 'counter';
  useEscapeKey(isDraftOpen ? props.onCancelDraft : null, 'band');
  if (mode === 'own-offer') {
    return (
      <div className="flex min-h-16 shrink-0 items-stretch gap-1">
        <IconButton
          concept="marker.refuse"
          label={t('trade.withdraw')}
          tone="stop"
          size="round"
          onPress={props.onWithdraw}
        />
        <div
          className={clsx(
            'grid min-w-0 flex-1 gap-1',
            props.answers.length > MOST_ANSWERS_PER_ROW
              ? 'grid-cols-3'
              : 'auto-cols-fr grid-flow-col',
          )}
        >
          {props.answers.map((answer) => (
            <OfferAnswerButton
              key={answer.seat}
              answer={answer}
              name={props.nameOf(answer.seat)}
              paint={props.paintOf(answer.seat)}
              label={
                answer.counter === null
                  ? t('trade.confirmWith', { name: props.nameOf(answer.seat) })
                  : t('trade.confirmCounterWith', {
                      name: props.nameOf(answer.seat),
                      ...spokenTerms(answer.counter),
                    })
              }
              onPress={() => props.onConfirmWith(answer.seat)}
            />
          ))}
        </div>
      </div>
    );
  }
  if (mode === 'counter') {
    return (
      <div className="flex min-h-16 shrink-0 items-center gap-2">
        <IconButton
          concept="marker.refuse"
          label={t('cancel')}
          tone="stop"
          size="round"
          onPress={props.onCancelDraft}
        />
        <span className="flex-1" />
        <IconButton
          concept="action.offer-trade"
          label={t('trade.counter')}
          tone="go"
          size="wide"
          isDisabled={!props.canSendCounter}
          onPress={props.onSendCounter}
        />
      </div>
    );
  }
  if (mode === 'draft') {
    return (
      <div className="flex min-h-16 shrink-0 items-center gap-2">
        <IconButton
          concept="marker.refuse"
          label={t('cancel')}
          tone="stop"
          size="round"
          onPress={props.onCancelDraft}
        />
        <TableButton
          label={
            props.bankRate === null
              ? t('trade.bank')
              : t('trade.bankAtRate', { rate: props.bankRate })
          }
          tone="go"
          size="wide"
          isDisabled={!props.canTradeWithBank}
          onPress={props.onTradeWithBank}
        >
          <GameIcon concept="action.trade-with-bank" size={22} />
          {props.bankRate === null ? null : (
            <span
              className="border-on-dark rounded-card bg-yes-edge/60 border-2 px-1.5 text-base leading-6"
              data-testid="bank-rate"
            >
              {t('board.portRate', { rate: props.bankRate })}
            </span>
          )}
        </TableButton>
        <IconButton
          concept="ui.send-offer"
          label={t('trade.send')}
          tone="go"
          size="wide"
          isDisabled={!props.canSendOffer}
          onPress={props.onSendOffer}
        />
      </div>
    );
  }
  if (mode === 'setup') {
    return (
      <div className="flex min-h-14 shrink-0 gap-1" role="group" aria-label={t('setup.label')}>
        {SETUP_STEPS.map((step, index) => (
          <span
            key={index}
            className={clsx(
              'rounded-panel flex flex-1 items-center justify-center',
              SETUP_STEP_CLASS[selectSetupStepState(index, props.setupStep)],
            )}
          >
            <GameIcon concept={`action.place-${step}`} size={24} />
          </span>
        ))}
      </div>
    );
  }
  const ownAwards = listHeldAwards(props.ownPanel);
  return (
    <div className="flex min-h-16 shrink-0 gap-1">
      <button
        type="button"
        onClick={props.onOpenOwnSeat}
        aria-label={withAwards(
          t('panel.own', {
            points: t('panel.points', { count: props.ownPoints }),
            cards: t('panel.cards', { count: props.ownCards }),
          }),
          ownAwards,
        )}
        className={clsx(
          'pressable bg-parchment-light rounded-panel shadow-button flex shrink-0 flex-col items-center justify-center border-b-4',
          ownAwards.length === 0 ? 'gap-0.5' : 'pt-0.5',
          props.buildTiles.length > CLASSIC_TILE_COUNT ? 'w-12' : 'w-16',
        )}
        style={{ borderBottomColor: props.ownPaint?.body }}
      >
        <PointsCoin points={props.ownPoints} />
        <span className="flex items-center gap-0.5 text-base leading-5">
          <GameIcon concept="marker.hand" size={14} />
          {props.ownCards}
        </span>
        {ownAwards.length === 0 ? null : (
          <span className="flex items-center gap-px">
            <HeldAwardIcons awards={ownAwards} size={14} />
          </span>
        )}
      </button>
      {props.buildTiles.map((tile) => {
        const canPlan = props.isPlanning && isPlanChoice(tile.choice);
        const name = t(selectBuildLabelKey(tile.choice));
        return (
          <BuildTile
            key={tile.choice}
            concept={tile.concept}
            cost={tile.cost}
            label={canPlan ? t('plan.tile', { build: name }) : name}
            left={tile.left}
            isAvailable={tile.isAvailable || canPlan}
            isChosen={props.chosenBuild === tile.choice}
            isPlanning={canPlan}
            onPress={() => props.onChooseBuild(tile)}
          />
        );
      })}
    </div>
  );
}
