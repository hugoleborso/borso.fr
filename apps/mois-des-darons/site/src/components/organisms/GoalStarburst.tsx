/** @Feature account */

import type { CompetitionPhase } from '@domain/competition.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { Starburst } from '../atoms/Starburst';
import { Sheet } from '../molecules/Sheet';
import { selectGoalStarburstView } from './goal-starburst.core';
import { GoalForm } from './GoalForm';

interface GoalStarburstProps {
  readonly goalPoints: number | null;
  readonly phase: CompetitionPhase;
  readonly isChangeable?: boolean;
}

// @FollowsBlueprint organism-mutation-panel
export function GoalStarburst({ goalPoints, phase, isChangeable = false }: GoalStarburstProps) {
  const { t } = useTranslation();
  const [isPicking, setIsPicking] = useState(false);

  const isMissing = goalPoints === null;
  const view = selectGoalStarburstView({ goalPoints, phase, isChangeable });
  const isLocked = view === 'locked';
  if (view === 'hidden') return null;
  if (view !== 'pickable') {
    return (
      <span className="relative">
        <Starburst label={t('goal.label')}>{goalPoints}</Starburst>
        {isLocked ? (
          <span
            title={t('goal.locked')}
            className="absolute -right-2 -bottom-2 grid size-[min(2.25rem,var(--burst-size)*0.291)] place-items-center bg-paper"
          >
            <Icon name="private" className="size-1/2" />
            <span className="sr-only">{t('goal.locked')}</span>
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-label={isMissing ? t('goal.pick') : t('goal.change', { goal: goalPoints })}
        title={isMissing ? t('goal.pick') : t('goal.change', { goal: goalPoints })}
        onClick={() => {
          setIsPicking(true);
        }}
        className="relative transition-transform hover:rotate-6"
      >
        <Starburst label={t('goal.label')}>
          {goalPoints ?? (
            <Icon
              name="add"
              className="size-[min(2.75rem,var(--burst-size)*0.38)]"
              strokeWidth={3}
            />
          )}
        </Starburst>
        {isMissing ? null : (
          <span className="absolute -right-2 -bottom-2 grid size-[min(2.25rem,var(--burst-size)*0.291)] place-items-center bg-paper">
            <Icon name="edit" className="size-1/2" />
          </span>
        )}
      </button>
      {isPicking ? (
        <Sheet
          title={t('goal.title')}
          onClose={() => {
            setIsPicking(false);
          }}
        >
          <GoalForm
            goalPoints={goalPoints}
            isLockedAtOnce={phase === 'running'}
            onSaved={() => {
              setIsPicking(false);
            }}
          />
        </Sheet>
      ) : null}
    </>
  );
}
