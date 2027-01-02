import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import clsx from 'clsx';
import { Fragment, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  formatEntryDetail,
  formatPointsOrPending,
  selectEntry,
  selectEntryPoints,
  selectPointsTone,
} from '@site/lib/game-scores.core';
import type { GamePlayer, GameRound } from '@site/lib/game-view.core';
import { scoreCellKey } from '@site/lib/score-cell-key.core';
import { selectRoundCheck } from '@site/lib/round-results.core';
import { NamedMark } from '../atoms/NamedMark';
import { ScoreCell } from '../atoms/ScoreCell';

export interface ScoreGridProps {
  readonly players: readonly GamePlayer[];
  readonly rounds: readonly GameRound[];
  readonly onOpenCell: (roundNumber: number, playerId: string) => void;
}

const NO_POINTS = '–';
const ROUND_COLUMN_ID = 'round';
const COLUMNS_IN_VIEW = 8;

function RoundNumberCell({ round }: { readonly round: GameRound }) {
  const { t } = useTranslation();
  const check = selectRoundCheck(round);
  return (
    <span
      aria-label={t('scores.roundCheck', {
        round: round.number,
        counted: check.counted,
        expected: check.expected,
      })}
      className={clsx(
        'sticky left-0 z-1 -mt-px flex flex-col items-center justify-center gap-1 border-t border-surface-2 text-sm font-bold',
        check.isBalanced ? 'text-muted-2' : 'text-accent',
      )}
    >
      {round.number}
      {check.isBalanced ? null : <span className="size-1.5 rounded-full bg-accent" />}
    </span>
  );
}

// @FollowsBlueprint molecule-presentational
export function ScoreGrid({ players, rounds, onOpenCell }: ScoreGridProps) {
  const { t } = useTranslation();
  const playedRounds = useMemo(() => [...rounds], [rounds]);
  const columns = useMemo<ColumnDef<GameRound>[]>(
    () => [
      {
        id: ROUND_COLUMN_ID,
        header: () => (
          <>
            <span className="sticky left-0 -z-1 col-start-1 row-start-1 -my-2 -mr-[100vw] w-screen bg-panel" />
            <span className="sticky left-0 z-1 col-start-1 row-start-1 -my-2 bg-panel" />
          </>
        ),
        cell: ({ row }) => <RoundNumberCell round={row.original} />,
      },
      ...players.map((player): ColumnDef<GameRound> => ({
        id: player.id,
        header: () => (
          <NamedMark
            avatar={player.avatar}
            color={player.color}
            name={player.name}
            size="tiny"
            layout="under"
            nameStyle="caption"
          />
        ),
        cell: ({ row }) => {
          const round = row.original;
          const points = selectEntryPoints(round, player.id);
          const shown = formatPointsOrPending(points, NO_POINTS);
          return (
            <ScoreCell
              points={shown}
              tone={selectPointsTone(points)}
              detail={formatEntryDetail(selectEntry(round, player.id))}
              label={t('scores.cell', { name: player.name, round: round.number, points: shown })}
              cellKey={scoreCellKey(round.number, player.id)}
              onPress={() => {
                onOpenCell(round.number, player.id);
              }}
            />
          );
        },
      })),
    ],
    [players, onOpenCell, t],
  );
  // eslint-disable-next-line react-hooks/incompatible-library -- @tanstack/react-table's useReactTable returns functions the React Compiler cannot memoize, so it skips compiling this component; the table object is read only by this component's own JSX below and never handed to a memoized child, so the skip changes nothing observable
  const table = useReactTable({
    data: playedRounds,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (round) => String(round.number),
  });
  const layout = {
    gridTemplateColumns: `1.25rem repeat(${String(players.length)}, minmax(min(2.75rem, calc((100vw - 1.5rem) / ${String(Math.min(players.length, COLUMNS_IN_VIEW))})), 1fr))`,
  };
  return (
    <section
      aria-label={t('scores.detail')}
      data-scrolls-sideways={players.length > COLUMNS_IN_VIEW ? true : undefined}
      // eslint-disable-next-line borso/no-vertical-scroll-container -- holds the one list of the rounds tab, the rounds, under the row of players that stays in view
      className="min-h-0 scroll-pl-5 overflow-auto panel sm:rounded-tile"
    >
      <div className="min-w-fit overflow-clip">
        <div
          aria-hidden="true"
          className="sticky top-0 left-0 z-1 -mb-[100svh] h-svh w-5 bg-panel"
        />
        {table.getHeaderGroups().map((headerGroup) => (
          <div
            key={headerGroup.id}
            className="sticky top-0 z-10 grid py-2"
            style={layout}
            aria-hidden="true"
          >
            {headerGroup.headers.map((header) => (
              <Fragment key={header.id}>
                {flexRender(header.column.columnDef.header, header.getContext())}
              </Fragment>
            ))}
          </div>
        ))}
        <ol className="m-0 list-none p-0">
          {table.getRowModel().rows.map((row) => (
            <li key={row.id} className="grid border-t border-surface-2" style={layout}>
              {row.getVisibleCells().map((cell) => (
                <Fragment key={cell.id}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </Fragment>
              ))}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
