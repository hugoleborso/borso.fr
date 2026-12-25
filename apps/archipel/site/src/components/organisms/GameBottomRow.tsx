import { GameIcon } from '@site/components/atoms/GameIcon';
import { TableButton } from '@site/components/atoms/TableButton';
import { BuildTile } from '@site/components/molecules/BuildTile';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { IconButton } from '@site/components/molecules/IconButton';
import { OwnTile } from '@site/components/molecules/OwnTile';
import { selectBuildLabelKey } from '@site/lib/game-labels.core';
import type { BuildChoice, BuildTileState } from '@site/lib/build-choices.core';
import { type BottomMode, selectSetupStepState } from '@site/lib/game-hand.core';
import { type PanelState, SETUP_STEPS } from '@site/lib/game-screen.core';
import { listHeldAwards } from '@site/lib/held-awards.core';
import { useSpokenAwards } from '@site/lib/spoken-names.hook';
import { useEscapeKey } from '@site/lib/escape-key.hook';
import { clsx } from 'clsx';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';

interface GameBottomRowProps {
  readonly mode: BottomMode;
  readonly buildTiles: readonly BuildTileState[];
  readonly chosenBuild: BuildChoice | null;
  readonly canPlan: (choice: BuildChoice) => boolean;
  readonly setupStep: number;
  readonly ownPoints: number;
  readonly ownCards: number;
  readonly ownPanel: PanelState | null;
  readonly canSendCounter: boolean;
  readonly canTradeWithBank: boolean;
  readonly bankRate: number | null;
  readonly canSendOffer: boolean;
  readonly onCancelDraft: () => void;
  readonly onSendCounter: () => void;
  readonly onTradeWithBank: () => void;
  readonly onSendOffer: () => void;
  readonly onChooseBuild: (tile: BuildTileState) => void;
  readonly onOpenOwnSeat: () => void;
}

const SETUP_STEP_CLASS = {
  done: 'bg-parchment/60 opacity-40',
  current: 'brass-fill',
  next: 'bg-parchment/60',
} as const;

const CLASSIC_TILE_COUNT = 4;

function DraftControls(props: GameBottomRowProps) {
  const { t } = useTranslation('game');
  const isCounter = props.mode === 'counter';
  return (
    <div className="flex h-full min-w-0 flex-1 items-center gap-2">
      <IconButton
        concept="marker.refuse"
        label={t('cancel')}
        tone="stop"
        size="round"
        onPress={props.onCancelDraft}
      />
      {isCounter ? (
        <span className="flex-1" />
      ) : (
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
      )}
      <IconButton
        concept={isCounter ? 'action.offer-trade' : 'ui.send-offer'}
        label={isCounter ? t('trade.counter') : t('trade.send')}
        tone="go"
        size="wide"
        isDisabled={isCounter ? !props.canSendCounter : !props.canSendOffer}
        onPress={isCounter ? props.onSendCounter : props.onSendOffer}
      />
    </div>
  );
}

function SetupSteps({ setupStep: current, ownPanel }: GameBottomRowProps) {
  const { t } = useTranslation('game');
  return (
    <div className="flex min-w-0 flex-1 gap-1" role="group" aria-label={t('setup.label')}>
      {SETUP_STEPS.map((step, index) => (
        <span
          key={index}
          className={clsx(
            'rounded-tile flex flex-1 items-center justify-center',
            SETUP_STEP_CLASS[selectSetupStepState(index, current)],
          )}
        >
          <ConceptIcon
            concept={`action.place-${step}`}
            colour={ownPanel?.colour ?? null}
            size={28}
            className="lg:size-9"
          />
        </span>
      ))}
    </div>
  );
}

function BuildTiles(props: GameBottomRowProps) {
  const { t } = useTranslation('game');
  return props.buildTiles.map((tile) => {
    const canPlan = props.canPlan(tile.choice);
    const name = t(selectBuildLabelKey(tile.choice));
    return (
      <BuildTile
        key={tile.choice}
        concept={tile.concept}
        colour={props.ownPanel?.colour ?? null}
        cost={tile.cost}
        label={canPlan ? t('plan.tile', { build: name }) : name}
        left={tile.left}
        isAvailable={tile.isAvailable || canPlan}
        isChosen={props.chosenBuild === tile.choice}
        isPlanning={canPlan}
        onPress={() => props.onChooseBuild(tile)}
      />
    );
  });
}

const BAND: Readonly<Record<BottomMode, ComponentType<GameBottomRowProps>>> = {
  counter: DraftControls,
  draft: DraftControls,
  setup: SetupSteps,
  build: BuildTiles,
};

// @FollowsBlueprint organism-one-band-answering-the-moment
export function GameBottomRow(props: GameBottomRowProps) {
  const { t } = useTranslation('game');
  const withAwards = useSpokenAwards();
  const { mode, ownPanel } = props;
  const Band = BAND[mode];
  const isDraftOpen = mode === 'draft' || mode === 'counter';
  useEscapeKey(isDraftOpen ? props.onCancelDraft : null, 'band');
  return (
    <div className="flex h-17 shrink-0 gap-1 lg:h-20" data-testid="bottom-row">
      <OwnTile
        panel={ownPanel}
        points={props.ownPoints}
        cards={props.ownCards}
        label={withAwards(
          t('panel.own', {
            points: t('panel.points', { count: props.ownPoints }),
            cards: t('panel.cards', { count: props.ownCards }),
          }),
          listHeldAwards(ownPanel),
        )}
        isNarrow={props.buildTiles.length > CLASSIC_TILE_COUNT}
        onPress={props.onOpenOwnSeat}
      />
      <Band {...props} />
    </div>
  );
}
