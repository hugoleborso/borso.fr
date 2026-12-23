/** @Feature successes */

import { useTranslation } from 'react-i18next';
import { useStandings } from '../../lib/queries/standings.queries';
import type { Success } from '../../lib/queries/successes.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PosterBand } from '../atoms/PosterBand';
import { Starburst } from '../atoms/Starburst';
import { findOwnTotal } from './won-points-panel.core';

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
    <div className="flex flex-auto flex-col">
      <h1 className="mx-auto w-full max-w-360 px-5 pt-6 font-display text-[2.5rem] leading-[1.15] text-balance wrap-break-word lg:px-10 lg:text-6xl lg:leading-[1.15]">
        {success.task.title}
      </h1>
      <div className="relative my-auto">
        <PosterBand size="poster" isStruck>
          <span role="status">{t('declare.won', { points: success.points })}</span>
        </PosterBand>
        {total === null ? null : (
          <span className="absolute right-5 -bottom-4 motion-safe:animate-burst-in lg:right-24 lg:bottom-2 lg:origin-bottom-right lg:scale-150">
            <Starburst label={t('declare.total')}>{total}</Starburst>
          </span>
        )}
      </div>
      <span className="mx-auto grid w-full max-w-360 p-5 lg:justify-start lg:px-10 lg:pb-10">
        <Button size="lg" onClick={onOpenFeed}>
          <Icon name="feed" />
          {t('declare.open-feed')}
        </Button>
      </span>
    </div>
  );
}
