import type { Action } from '@domain/action.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { TrackState } from '@site/lib/cities-screen.core';
import { selectCardConcept } from '@site/lib/game-hand.core';
import { selectTrackLabelKey } from '@site/lib/game-labels.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface ImprovementRowProps {
  readonly tracks: readonly TrackState[];
  readonly onImprove: (action: Action) => void;
}

const TRACK_TEXT = {
  science: 'text-track-science',
  trade: 'text-track-trade',
  politics: 'text-track-politics',
} as const;

const TRACK_FILL = {
  science: 'bg-track-science',
  trade: 'bg-track-trade',
  politics: 'bg-track-politics',
} as const;

// @FollowsBlueprint organism-presentational
export function ImprovementRow({ tracks, onImprove }: ImprovementRowProps) {
  const { t } = useTranslation('cities');
  return (
    <div className="flex shrink-0 gap-2" role="group" aria-label={t('improvement.label')}>
      {tracks.map(({ track, level, top, cost, commodity, improve, hasMetropolis }) => (
        <button
          key={track}
          type="button"
          disabled={improve === null}
          onClick={improve === null ? undefined : () => onImprove(improve)}
          aria-label={t('improvement.track', { track: t(selectTrackLabelKey(track)), level, top })}
          data-track={track}
          className={clsx(
            'pressable focus-ring rounded-tile flex min-w-0 flex-auto flex-col justify-between gap-1.5 border-[2.5px] px-1.5 py-1.5',
            improve === null ? 'bg-pale border-transparent' : 'bg-panel border-sun',
          )}
        >
          <span className="flex flex-wrap items-center justify-between gap-x-1 text-label leading-5 font-semibold tracking-tight">
            {t(selectTrackLabelKey(track))}
            {cost === null ? null : (
              <span className="flex items-center gap-0.5" data-track-cost>
                {cost}
                <GameIcon
                  concept={selectCardConcept(commodity)}
                  size={16}
                  className={TRACK_TEXT[track]}
                />
              </span>
            )}
          </span>
          <span className="flex h-3.5 items-center gap-0.75">
            {Array.from({ length: top }, (_, pip) => (
              <span
                key={pip}
                className={clsx(
                  'h-2.25 min-w-0 flex-1 rounded-sm',
                  pip < level ? TRACK_FILL[track] : 'bg-faint',
                )}
              />
            ))}
            {hasMetropolis ? (
              <GameIcon concept="marker.metropolis" size={14} className="text-gold-deep shrink-0" />
            ) : null}
          </span>
        </button>
      ))}
    </div>
  );
}
