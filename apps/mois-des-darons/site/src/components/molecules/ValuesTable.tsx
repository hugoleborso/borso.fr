import { clsx } from 'clsx';
import type { ValuesTable as Values } from '../../lib/board-data/board-values.types';
import { focusWhenShown } from '../../lib/shown-focus.adapter';
import { Icon } from '../atoms/Icon';
import { SeriesSwatch } from '../atoms/SeriesSwatch';

interface ValuesTableProps extends Values {
  readonly pickedKey: string | null;
  readonly onOpen: (key: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function ValuesTable({ headings, rows, pickedKey, onOpen }: ValuesTableProps) {
  return (
    <table className="w-full border-collapse text-[0.9375rem] leading-tight">
      <thead>
        <tr className="align-bottom">
          {headings.map((heading, column) => (
            <th
              key={heading}
              scope="col"
              className={clsx(
                'sticky top-0 z-1 border-b-2 border-ink bg-paper pt-2.5 pb-1.5 text-[0.8125rem] font-semibold text-ink-soft',
                column === 0 ? 'text-left' : 'pl-3 text-right sideways:pl-2',
              )}
            >
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, color, name, figures, tapEffect }) => {
          const canOpen = tapEffect === 'open';
          const isPicked = key === pickedKey;
          return (
            <tr
              key={key}
              className={clsx(
                'border-b border-line',
                tapEffect !== null && 'relative hover:bg-sunk',
                isPicked && 'bg-sunk',
              )}
            >
              <th scope="row" className="py-0 text-left font-medium wrap-anywhere">
                {tapEffect === null ? (
                  <span className="flex min-h-9 items-center py-1.5">{name}</span>
                ) : (
                  <button
                    ref={isPicked ? focusWhenShown : null}
                    type="button"
                    aria-pressed={canOpen ? undefined : isPicked}
                    onClick={() => {
                      onOpen(key);
                    }}
                    className="flex min-h-11 w-full items-center gap-2 py-1.5 text-left font-bold after:absolute after:inset-0"
                  >
                    {color === null ? null : <SeriesSwatch color={color} />}
                    {name}
                    {canOpen ? (
                      <Icon name="open" className="size-4 shrink-0 text-ink-faint" />
                    ) : null}
                  </button>
                )}
              </th>
              {figures.map((figure, column) => (
                <td
                  key={headings[column + 1]}
                  className="pl-3 text-right sideways:pl-2 font-bold tabular-nums"
                >
                  {figure}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
