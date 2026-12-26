import type { PlayerColour } from '@domain/game-settings.types';
import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import type { ReactNode } from 'react';

export interface CountColumn {
  readonly key: string;
  readonly label: string;
  readonly icon: ReactNode;
}

export interface CountRow {
  readonly seat: number;
  readonly name: string;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly isBot: boolean;
  readonly counts: Readonly<Record<string, number>>;
}

interface SeatCountsTableProps {
  readonly caption: string;
  readonly columns: readonly CountColumn[];
  readonly rows: readonly CountRow[];
}

// @FollowsBlueprint molecule-presentational
export function SeatCountsTable({ caption, columns, rows }: SeatCountsTableProps) {
  return (
    <table className="w-full table-fixed border-separate border-spacing-y-1.5 short:border-spacing-y-1">
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{caption}</th>
          {columns.map((column) => (
            <th key={column.key} scope="col">
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.seat}>
            <th scope="row" className="w-9 text-left font-normal">
              <SeatDisc nickname={row.nickname} colour={row.colour} isBot={row.isBot} />
              <span className="sr-only">{row.name}</span>
            </th>
            {columns.map((column) => (
              <td key={column.key} className="text-sm">
                <span className="flex items-center gap-1">
                  {column.icon}
                  <span className="digits min-w-[2ch]">{row.counts[column.key] ?? 0}</span>
                </span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
