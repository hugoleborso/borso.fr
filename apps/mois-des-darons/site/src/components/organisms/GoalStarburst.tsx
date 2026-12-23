/** @Feature account */

import type { CompetitionPhase } from '@domain/competition.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { Starburst } from '../atoms/Starburst';
import { Sheet } from '../molecules/Sheet';
import { GoalForm } from './GoalForm';

interface GoalStarburstProps {
  readonly goalPoints: number | null;
  readonly phase: CompetitionPhase;
}

// @FollowsBlueprint organism-mutation-panel
export function GoalStarburst({ goalPoints, phase }: GoalStarburstProps) {
  const { t } = useTranslation();
  const [isPicking, setIsPicking] = useState(false);

  if (goalPoints !== null) return <Starburst label={t('goal.label')}>{goalPoints}</Starburst>;
  if (phase === 'over') return null;
  return (
    <>
      <button
        type="button"
        aria-label={t('goal.pick')}
        title={t('goal.pick')}
        onClick={() => {
          setIsPicking(true);
        }}
        className="transition-transform hover:rotate-6"
      >
        <Starburst label={t('goal.label')}>
          <Icon name="add" className="size-11" strokeWidth={3} />
        </Starburst>
      </button>
      {isPicking ? (
        <Sheet
          title={t('goal.title')}
          onClose={() => {
            setIsPicking(false);
          }}
        >
          <GoalForm
            goalPoints={null}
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
