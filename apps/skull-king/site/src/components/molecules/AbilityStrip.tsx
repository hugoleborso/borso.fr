import clsx from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BidAdjustment } from '@domain/scoring.core';
import {
  type Ability,
  type OpenAbility,
  selectHarrySteps,
  selectOpenAfterStep,
  selectRascalSteps,
  type StepDirection,
  type StepView,
  toggleAbility,
} from '@site/lib/ability-stepper.core';
import { HARRY_CARD_IMAGE, RASCAL_CARD_IMAGE } from '@site/lib/card-faces.core';
import type { GameEntry } from '@site/lib/game-view.core';
import { formatBidAdjustment, formatRascalBadge } from '@site/lib/round-results.core';
import { CardTile } from '../atoms/CardTile';
import { Stepper } from '../atoms/Stepper';

const PLACEMENTS = {
  besideBonuses: {
    strip: 'contents',
    cards: 'col-start-2 row-span-2 row-start-1 flex-col gap-1',
    stepper: 'row-start-2',
  },
  besideBonusesWhenShort: {
    strip: 'flex items-center gap-1.5 short:contents',
    cards:
      'gap-1.5 short:col-start-2 short:row-span-2 short:row-start-1 short:flex-col short:gap-1',
    stepper: 'short:row-start-2',
  },
  besideTwoRowsOfBonuses: {
    strip: 'flex flex-col items-center gap-1',
    cards: 'flex-col gap-1',
    stepper: 'flex-col gap-1 *:w-11',
  },
  beforeTricksWhenShort: {
    strip: 'flex items-center gap-1.5 short:contents',
    cards: 'gap-1.5 short:-order-1 short:gap-1',
    stepper: '',
  },
} as const;

export interface AbilityStripProps {
  readonly entry: GameEntry;
  readonly placement: keyof typeof PLACEMENTS;
  readonly isHarryLocked: boolean;
  readonly isRascalLocked: boolean;
  readonly onAdjustBid: (picked: BidAdjustment) => void;
  readonly onStepRascalBet: (direction: StepDirection) => void;
}

// @FollowsBlueprint molecule-local-state
export function AbilityStrip(props: AbilityStripProps) {
  const { entry, placement, isHarryLocked, isRascalLocked, onAdjustBid, onStepRascalBet } = props;
  const { t } = useTranslation();
  const [openAbility, setOpenAbility] = useState<OpenAbility>(null);
  const adjustment = formatBidAdjustment(entry.bidAdjustment);
  const rascalBadge = formatRascalBadge(entry);
  const stepsOf: Readonly<Record<Ability, readonly StepView[]>> = {
    harry: selectHarrySteps(entry.bidAdjustment),
    rascal: selectRascalSteps(entry.rascalBet),
  };
  const onStepOf: Readonly<Record<Ability, (direction: StepDirection) => void>> = {
    harry: onAdjustBid,
    rascal: onStepRascalBet,
  };

  return (
    <div className={PLACEMENTS[placement].strip}>
      <div className={clsx('flex', PLACEMENTS[placement].cards)}>
        <CardTile
          source={HARRY_CARD_IMAGE}
          size="small"
          label={t('scoring.harry', { adjustment: adjustment ?? t('scoring.harryNone') })}
          isLit={adjustment !== null}
          badge={adjustment}
          isDisabled={isHarryLocked}
          onPress={() => {
            setOpenAbility(toggleAbility(openAbility, 'harry'));
          }}
        />
        <CardTile
          source={RASCAL_CARD_IMAGE}
          size="small"
          label={t('scoring.rascal', { bet: entry.rascalBet })}
          isLit={rascalBadge !== null}
          badge={rascalBadge}
          isDisabled={isRascalLocked}
          onPress={() => {
            setOpenAbility(toggleAbility(openAbility, 'rascal'));
          }}
        />
      </div>
      {openAbility === null ? null : (
        <Stepper
          className={clsx('ml-auto', PLACEMENTS[placement].stepper)}
          steps={stepsOf[openAbility].map((step) => ({
            text: step.text,
            label: t(step.labelKey),
            isDisabled: step.isDisabled,
            isPressed: step.isPressed,
            onPress: () => {
              onStepOf[openAbility](step.direction);
              setOpenAbility(selectOpenAfterStep(openAbility));
            },
          }))}
        />
      )}
    </div>
  );
}
