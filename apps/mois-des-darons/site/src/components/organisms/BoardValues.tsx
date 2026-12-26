/** @Feature boards */

import type { ReadValues } from '../../lib/board-data/board-values.types';
import { focusWhenShown } from '../../lib/shown-focus.adapter';
import { Icon } from '../atoms/Icon';
import { SeriesSwatch } from '../atoms/SeriesSwatch';
import { ValuesTable } from '../molecules/ValuesTable';

interface BoardValuesProps {
  readonly values: ReadValues;
  readonly onOpen: (key: string | null) => void;
}

// @FollowsBlueprint organism-presentational
export function BoardValues({ values: { opened, pickedKey, table }, onOpen }: BoardValuesProps) {
  return (
    <div className="flex min-h-0 flex-1 basis-0 flex-col sideways:max-w-80 lg:max-w-88">
      {opened === null ? null : (
        <button
          key={`opened ${opened.key}`}
          ref={focusWhenShown}
          type="button"
          aria-expanded="true"
          onClick={() => {
            onOpen(null);
          }}
          className="flex min-h-12 shrink-0 items-center gap-2 bg-sunk pr-5 pl-2 text-left leading-tight font-bold hover:bg-line focus-visible:-outline-offset-3"
        >
          <Icon name="back" className="size-6 shrink-0" />
          {opened.color === null ? null : <SeriesSwatch color={opened.color} />}
          <span className="min-w-0 flex-1 wrap-anywhere">{opened.name}</span>
          <span className="flex shrink-0 gap-3 tabular-nums">
            {opened.figures.map((figure, column) => (
              <span key={column}>{figure}</span>
            ))}
          </span>
        </button>
      )}
      <div
        key={`values of ${opened?.key ?? 'all'}`}
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the sheet, the values of its component
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-3 sideways:px-3"
      >
        <ValuesTable {...table} pickedKey={pickedKey} onOpen={onOpen} />
      </div>
    </div>
  );
}
