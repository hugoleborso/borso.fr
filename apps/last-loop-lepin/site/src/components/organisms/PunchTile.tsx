import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import type { RunnerDto } from '../../lib/race.types';
import { isTileHeld, type MarkPlace } from './being-marked.core';
import { useIsBeingMarked } from './being-marked.hook';
import {
  describeRunnerForPunch,
  type PunchTileTone,
  type PunchTileView,
  selectRunnerBibText,
} from './punch-panel.core';

const TILE_CLASS =
  'flex min-h-16 w-full min-w-0 flex-col items-center justify-center gap-0.5 border-2 border-ink px-[3px] py-1 transition-transform duration-150 active:scale-[0.97] disabled:cursor-progress disabled:opacity-60';

const TILE_CLASS_BY_TONE: Readonly<Record<PunchTileTone, string>> = {
  pending: 'bg-bg-elev text-ink',
  punched: 'bg-forest text-paper',
  late: 'bg-bg-elev text-ink border-warn',
};

interface PunchTileProps {
  readonly tile: PunchTileView;
  readonly place: MarkPlace;
  readonly onMark: (runner: RunnerDto) => void;
}

// @FollowsBlueprint organism-mutation-panel
export function PunchTile({ tile, place, onMark }: PunchTileProps) {
  const { t } = useTranslation();
  const { runner } = tile.entry;
  const isBeingMarked = useIsBeingMarked(place, runner.slug);
  return (
    <button
      type="button"
      className={clsx(TILE_CLASS, TILE_CLASS_BY_TONE[tile.tone])}
      data-tone={tile.tone}
      aria-label={t('admin.punch.tile-label', { runner: describeRunnerForPunch(runner) })}
      onClick={() => {
        onMark(runner);
      }}
      disabled={isTileHeld({ isKeptInPlace: tile.isKeptInPlace, isBeingMarked })}
    >
      <span className="font-display type-24 leading-none tabular-nums">
        {selectRunnerBibText(runner.bib)}
      </span>
      <span className="max-w-full break-words font-display text-[11px] font-bold leading-tight tracking-[-0.02em] lg:text-[13px] lg:tracking-normal">
        {runner.displayName}
      </span>
    </button>
  );
}
