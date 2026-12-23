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
    <div className="flex shrink-0 gap-1" role="group" aria-label={t('improvement.label')}>
      {tracks.map((track) => {
        const { improve } = track;
        const pips = Array.from({ length: track.top }, (_, level) => level);
        return (
          <button
            key={track.track}
            type="button"
            disabled={improve === null}
            onClick={improve === null ? undefined : () => onImprove(improve)}
            aria-label={t('improvement.track', {
              track: t(selectTrackLabelKey(track.track)),
              level: track.level,
              top: track.top,
            })}
            data-track={track.track}
            className={clsx(
              'pressable focus-ring bg-parchment-light rounded-full shadow-button flex h-9 min-w-0 flex-1 items-center gap-1 border px-2 disabled:shadow-none',
              improve === null ? 'border-parchment-edge/40' : 'border-gold border-2',
            )}
          >
            <GameIcon
              concept={`track.${track.track}`}
              size={20}
              className={clsx('shrink-0', TRACK_TEXT[track.track])}
            />
            <span className="flex flex-1 items-center justify-center gap-0.5">
              {pips.map((level) => (
                <span
                  key={level}
                  className={clsx(
                    'h-2.5 min-w-0 flex-1 rounded-sm',
                    level < track.level ? TRACK_FILL[track.track] : 'bg-parchment-edge/30',
                  )}
                />
              ))}
            </span>
            {track.hasMetropolis ? (
              <GameIcon concept="marker.metropolis" size={16} className="text-gold-deep shrink-0" />
            ) : (
              <GameIcon
                concept={selectCardConcept(track.commodity)}
                size={14}
                className="text-ink-soft shrink-0"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
