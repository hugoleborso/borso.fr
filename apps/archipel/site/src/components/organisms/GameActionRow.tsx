import type { PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { TableButton } from '@site/components/atoms/TableButton';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { BuildButton } from '@site/components/molecules/BuildButton';
import { MainActionButton } from '@site/components/molecules/MainActionButton';
import { LogButton, type LogButtonProps } from '@site/components/organisms/LogButton';
import type { BuildAccess } from '@site/lib/build-access.core';
import type { BuildChoice } from '@site/lib/build-choices.core';
import { useEscapeKey } from '@site/lib/escape-key.hook';
import { type BottomMode, selectSetupStepState } from '@site/lib/game-hand.core';
import { selectCornerLabelKey } from '@site/lib/game-labels.core';
import {
  type CornerAction,
  readCornerAction,
  SETUP_STEPS,
  type ShownCorner,
} from '@site/lib/game-screen.core';
import { readCornerTally } from '@site/lib/rush-screen.core';
import { clsx } from 'clsx';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';

interface GameActionRowProps {
  readonly mode: BottomMode;
  readonly corner: CornerAction;
  readonly log: LogButtonProps | null;
  readonly build: BuildAccess;
  readonly chosenBuild: BuildChoice | null;
  readonly setupStep: number;
  readonly ownColour: PlayerColour | null;
  readonly canSend: boolean;
  readonly canTradeWithBank: boolean;
  readonly bankRate: number | null;
  readonly onToggleBuild: () => void;
  readonly onCorner: () => void;
  readonly onCancelDraft: () => void;
  readonly onSendCounter: () => void;
  readonly onTradeWithBank: () => void;
  readonly onSendOffer: () => void;
}

const CORNER_CONCEPTS = {
  roll: 'action.roll',
  'end-turn': 'action.end-turn',
  'pass-build-window': 'action.pass-build-window',
  'place-settlement': 'action.place-settlement',
  'place-road': 'action.place-road',
  'vote-done': 'action.vote-done',
  voted: 'action.vote-done',
  paused: 'ui.pause',
} as const satisfies Readonly<Record<ShownCorner['kind'], ShownConcept>>;

const SETUP_STEP_CLASS = {
  done: 'bg-panel/60 opacity-40',
  current: 'bg-panel turn-glow',
  next: 'bg-panel/60',
} as const;

const STEP_ICON_SIZE = 24;
const TRADE_ICON_SIZE = 22;

function DraftBand(props: GameActionRowProps) {
  const { t } = useTranslation('game');
  const { log, bankRate } = props;
  const isCounter = props.mode === 'counter';
  const isRefused = log?.shape === 'refusal';
  return (
    <>
      <TableButton tone="stop" size="square" label={t('cancel')} onPress={props.onCancelDraft}>
        <GameIcon concept="marker.refuse" size={TRADE_ICON_SIZE} />
      </TableButton>
      {log === null ? null : <LogButton {...log} />}
      {isCounter || isRefused ? null : (
        <TableButton
          label={bankRate === null ? t('trade.bank') : t('trade.bankAtRate', { rate: bankRate })}
          tone="paper"
          size="band"
          className="min-w-0 flex-1"
          isDisabled={!props.canTradeWithBank}
          onPress={props.onTradeWithBank}
        >
          <GameIcon concept="action.trade-with-bank" size={TRADE_ICON_SIZE} />
          {bankRate === null ? null : (
            <span data-testid="bank-rate">{t('board.portRate', { rate: bankRate })}</span>
          )}
        </TableButton>
      )}
      <TableButton
        label={isCounter ? t('trade.counter') : t('trade.send')}
        tone="go"
        size="band"
        className={isCounter || isRefused ? 'ml-auto shrink-0' : 'min-w-0 flex-1'}
        isDisabled={!props.canSend}
        onPress={isCounter ? props.onSendCounter : props.onSendOffer}
      >
        <GameIcon
          concept={isCounter ? 'action.offer-trade' : 'ui.send-offer'}
          size={TRADE_ICON_SIZE}
        />
      </TableButton>
    </>
  );
}

function SetupSteps({ setupStep: current, ownColour, log }: GameActionRowProps) {
  const { t } = useTranslation('game');
  const hasRoom = log === null || log.shape === 'round';
  return (
    <div
      className={clsx('flex h-11.5 min-w-0 gap-1 lg:h-14.5', hasRoom ? 'flex-1' : 'w-34 shrink-0')}
      role="group"
      aria-label={t('setup.label')}
    >
      {SETUP_STEPS.map((step, index) => (
        <span
          key={index}
          className={clsx(
            'rounded-tile flex min-w-0 flex-1 items-center justify-center',
            SETUP_STEP_CLASS[selectSetupStepState(index, current)],
          )}
        >
          <ConceptIcon
            concept={`action.place-${step}`}
            colour={ownColour}
            size={STEP_ICON_SIZE}
            className="lg:size-9"
          />
        </span>
      ))}
    </div>
  );
}

function MainAction({ corner, log, ownColour, onCorner }: GameActionRowProps) {
  const { t } = useTranslation('game');
  if (corner.kind === 'wait') return null;
  return (
    <span className="ml-auto flex shrink-0 lg:ml-0">
      <MainActionButton
        concept={CORNER_CONCEPTS[corner.kind]}
        colour={ownColour}
        label={t(selectCornerLabelKey(corner.kind))}
        tally={readCornerTally(corner)}
        isLabelHidden={log?.shape === 'refusal'}
        onPress={readCornerAction(corner) === null ? undefined : onCorner}
      />
    </span>
  );
}

function MomentBand(props: GameActionRowProps) {
  const { build, log } = props;
  const isSetup = props.mode === 'setup';
  return (
    <>
      {isSetup ? <SetupSteps {...props} /> : null}
      {build.button === null ? null : (
        <BuildButton
          shape={build.button}
          chosen={props.chosenBuild}
          colour={props.ownColour}
          isOpen={build.isPanelOpen}
          onPress={props.onToggleBuild}
        />
      )}
      {log === null ? null : <LogButton {...log} />}
      <MainAction {...props} />
    </>
  );
}

const BAND: Readonly<Record<BottomMode, ComponentType<GameActionRowProps>>> = {
  counter: DraftBand,
  draft: DraftBand,
  setup: MomentBand,
  build: MomentBand,
};

// @FollowsBlueprint organism-one-band-answering-the-moment
export function GameActionRow(props: GameActionRowProps) {
  const { mode } = props;
  const Band = BAND[mode];
  const isDraftOpen = mode === 'draft' || mode === 'counter';
  useEscapeKey(isDraftOpen ? props.onCancelDraft : null, 'band');
  return (
    <div
      className="@container flex h-12 shrink-0 items-start gap-2 px-1.5 lg:h-15.5 lg:w-92 lg:justify-end lg:gap-3 lg:pr-3"
      data-testid="action-row"
    >
      <Band {...props} />
    </div>
  );
}
