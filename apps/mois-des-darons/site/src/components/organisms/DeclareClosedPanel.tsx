/** @Feature successes */

import type { CompetitionPhase } from '@domain/competition.types';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PosterBand } from '../atoms/PosterBand';

const LOOK_BY_PHASE = {
  before: { title: 'declare.before', icon: 'tasks', action: 'declare.open-tasks' },
  over: { title: 'declare.over', icon: 'standings', action: 'declare.open-standings' },
} as const;

interface DeclareClosedPanelProps {
  readonly phase: Exclude<CompetitionPhase, 'running'>;
  readonly onLeave: () => void;
}

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function DeclareClosedPanel({ phase, onLeave }: DeclareClosedPanelProps) {
  const { t } = useTranslation();
  const look = LOOK_BY_PHASE[phase];
  return (
    <div className="flex flex-auto flex-col justify-center gap-8 pb-8">
      <PosterBand size="words">
        <h1>{t(look.title)}</h1>
      </PosterBand>
      <span className="mx-auto w-full max-w-360 px-5 lg:px-10">
        <Button variant="strong" onClick={onLeave}>
          <Icon name={look.icon} />
          {t(look.action)}
        </Button>
      </span>
    </div>
  );
}
