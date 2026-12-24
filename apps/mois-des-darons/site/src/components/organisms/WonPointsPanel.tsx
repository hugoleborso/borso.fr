/** @Feature successes */

import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useStandings } from '../../lib/queries/standings.queries';
import type { Success } from '../../lib/queries/successes.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PosterBand } from '../atoms/PosterBand';
import { Starburst } from '../atoms/Starburst';
import { selectTaskTitleFit, type TaskTitleFit } from '../atoms/task-title.core';
import { findOwnTotal } from './won-points-panel.core';

const CLASS_BY_TITLE_FIT: Readonly<Record<TaskTitleFit, string>> = {
  short: 'text-[2.5rem] leading-[1.15] lg:text-6xl lg:leading-[1.15]',
  long: 'text-[length:calc(1.875rem-var(--shell-shortage)*0.09)] leading-[1.15] lg:text-5xl lg:leading-[1.15]',
};

interface WonPointsPanelProps {
  readonly success: Success;
  readonly onOpenFeed: () => void;
}

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function WonPointsPanel({ success, onOpenFeed }: WonPointsPanelProps) {
  const { t } = useTranslation();
  const { data, isFetching } = useStandings();
  const total = isFetching ? null : findOwnTotal(data?.ranking, success.declaredBy.memberId);
  return (
    <div className="flex min-h-[calc(30rem-var(--shell-shortage)*0.55)] flex-[1_1_0] flex-col">
      <h1
        className={clsx(
          'mx-auto w-full max-w-360 shrink-0 px-5 pt-6 font-display text-balance wrap-break-word lg:px-10',
          CLASS_BY_TITLE_FIT[selectTaskTitleFit(success.task.title)],
        )}
      >
        {success.task.title}
      </h1>
      <div className="relative my-auto flex min-h-[calc(9rem-var(--shell-shortage)*0.3)] flex-col">
        <PosterBand size="poster" isStruck>
          <span role="status">{t('declare.won', { points: success.points })}</span>
        </PosterBand>
        {total === null ? null : (
          <span className="absolute right-5 -bottom-4 motion-safe:animate-burst-in lg:right-24 lg:bottom-2 lg:origin-bottom-right lg:scale-150">
            <Starburst label={t('declare.total')}>{total}</Starburst>
          </span>
        )}
      </div>
      <span className="mx-auto grid w-full max-w-360 shrink-0 p-5 lg:justify-start lg:px-10 lg:pb-10">
        <Button size="lg" onClick={onOpenFeed}>
          <Icon name="feed" />
          {t('declare.open-feed')}
        </Button>
      </span>
    </div>
  );
}
