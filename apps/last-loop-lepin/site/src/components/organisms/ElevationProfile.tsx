import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatElevationMetres } from '../../lib/formatters.utils';
import type { RaceEditionDto, RankedRunnerDto } from '../../lib/race.types';
import { PROFILE_AVATAR_CLASS } from '../../lib/runner-avatar.utils';
import { Show } from '../atoms/Show';
import { indexTrack } from './course-map.utils';
import { hasElevationSamples, listElevationPastilles } from './elevation-pastilles.core';
import { buildProfileGeometry } from './elevation-profile.utils';

interface ElevationProfileProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly now: Date;
  readonly observedFractions?: ReadonlyMap<string, number>;
}

const NO_OBSERVATIONS: ReadonlyMap<string, number> = new Map();

const VIEWBOX_WIDTH = 480;
const VIEWBOX_HEIGHT = 440;
const PERCENT = 100;
const GRADIENT_ID = 'elevation-fill';
const PASTILLE_CLASS =
  'absolute size-6 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-[600ms] ease-out';
const EMPTY_ELEVATIONS: readonly number[] = [];

function formatShare(position: number, length: number): string {
  return `${(position / length) * PERCENT}%`;
}

// @FollowsBlueprint organism-presentational
export function ElevationProfile({
  edition,
  ranked,
  now,
  observedFractions = NO_OBSERVATIONS,
}: ElevationProfileProps) {
  const { t } = useTranslation();
  const hasSamples = hasElevationSamples(edition);
  const geometry = buildProfileGeometry(
    edition.gpx.trackJson.pointElevations ?? EMPTY_ELEVATIONS,
    indexTrack(edition.gpx.trackJson.points).cumulative,
    VIEWBOX_WIDTH,
    VIEWBOX_HEIGHT,
  );
  const pastilles = listElevationPastilles(
    edition,
    ranked,
    now.getTime(),
    geometry,
    VIEWBOX_WIDTH,
    observedFractions,
  );

  return (
    <div className="flex h-full flex-col bg-bg-elev">
      <Show when={!hasSamples}>
        <div className="flex flex-1 items-center justify-center text-ink-3">
          {t('elevation.unavailable')}
        </div>
      </Show>
      <Show when={hasSamples}>
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <div
            role="img"
            aria-label={t('elevation.aria-label')}
            className="relative aspect-[12/11] w-[min(100cqw,calc(100cqh*12/11))] font-mono text-[11px] text-ink-3 tabular-nums"
          >
            <svg
              viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
              className="absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id={GRADIENT_ID} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {geometry.gridlines.map((gridline) => (
                <line
                  key={gridline.altitudeMetres}
                  x1={0}
                  x2={VIEWBOX_WIDTH}
                  y1={gridline.y}
                  y2={gridline.y}
                  stroke="var(--color-line)"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              ))}
              <polygon points={geometry.areaPolygonPoints} fill={`url(#${GRADIENT_ID})`} />
              <polyline
                points={geometry.linePolylinePoints}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            {geometry.gridlines.map((gridline) => (
              <span
                key={gridline.altitudeMetres}
                className="absolute left-[max(-2.125rem,calc((100%-100cqw)/2+2px))] leading-tight tracking-tighter [text-shadow:0_0_2px_var(--color-bg-elev),0_0_2px_var(--color-bg-elev)]"
                style={{
                  top: `max(0px, calc(${formatShare(gridline.y, VIEWBOX_HEIGHT)} - 1.25em))`,
                }}
              >
                {t('elevation.altitude', {
                  metres: formatElevationMetres(gridline.altitudeMetres),
                })}
              </span>
            ))}
            {pastilles.map((pastille) => (
              <span
                key={pastille.runnerKey}
                className={clsx(PROFILE_AVATAR_CLASS, PASTILLE_CLASS)}
                style={{
                  left: formatShare(pastille.centerX, VIEWBOX_WIDTH),
                  top: formatShare(pastille.centerY, VIEWBOX_HEIGHT),
                  background: pastille.backgroundColor,
                }}
                data-runner-slug={pastille.runnerSlug}
                data-floats-over
              >
                {pastille.initials}
                <Show when={pastille.photoUrl !== null}>
                  <img
                    src={pastille.photoUrl ?? ''}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                    data-surface="profile"
                  />
                </Show>
              </span>
            ))}
          </div>
        </div>
      </Show>
    </div>
  );
}
