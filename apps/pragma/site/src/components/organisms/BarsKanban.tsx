/** @Feature bars */

import type { JSX } from 'react';
import { formatCapacity } from '../../lib/formatters.utils';
import { ListRow } from '../molecules/ListRow';
import { joinSummaryItems } from '../molecules/summary-line.utils';
import { RecordName } from '../atoms/RecordName';

const DRAGGED_BAR_MIME = 'text/plain';

export interface BarsKanbanCard {
  readonly id: string;
  readonly name: string;
  readonly city: string | null;
  readonly capacity: number | null;
  readonly contactName: string | null;
  readonly ownerName: string | null;
  readonly moodLabel: string | null;
}

interface BarsKanbanProps<TStatus extends string> {
  readonly statuses: readonly TStatus[];
  readonly cardsByStatus: Readonly<Record<TStatus, readonly BarsKanbanCard[]>>;
  readonly statusLabel: (status: TStatus) => string;
  readonly onSelect: (barId: string) => void;
  readonly onMoveToStatus: (status: TStatus, draggedBarId: string) => void;
}

// @FollowsBlueprint organism-presentational
export function BarsKanban<TStatus extends string>(props: BarsKanbanProps<TStatus>): JSX.Element {
  return (
    <div className="grid min-h-0 flex-1 grid-cols-5 grid-rows-[minmax(0,1fr)] gap-3.5">
      {props.statuses.map((status) => (
        <section
          key={status}
          className="bg-sunk rounded-lg p-3 min-h-0 flex flex-col gap-2"
          aria-label={props.statusLabel(status)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            props.onMoveToStatus(status, event.dataTransfer.getData(DRAGGED_BAR_MIME));
          }}
        >
          <h3 className="font-medium text-label tracking-wider uppercase text-ink-soft mx-1 mt-1 mb-1.5 flex items-center gap-2">
            {props.statusLabel(status)}
            <span className="font-mono text-ink-soft">{props.cardsByStatus[status].length}</span>
          </h3>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- the bars of one status, the one list of the column, on a page that stays still
            className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto overscroll-contain p-0"
          >
            {props.cardsByStatus[status].map((card) => (
              <li key={card.id}>
                <ListRow
                  isChevronShown={false}
                  className="block rounded-md border border-rule bg-leaf px-3 py-2.5 cursor-grab transition-colors hover:border-rule-strong"
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData(DRAGGED_BAR_MIME, card.id)}
                  onClick={() => props.onSelect(card.id)}
                >
                  <RecordName name={card.name} className="text-meta font-medium text-ink mb-1" />
                  <div className="text-meta font-mono text-ink-soft tracking-wide">
                    {card.city ?? ''} · {formatCapacity(card.capacity)}
                  </div>
                  {card.contactName === null ? null : (
                    <RecordName
                      name={card.contactName}
                      keptLines="one"
                      className="text-meta text-ink-soft mt-1.5"
                    />
                  )}
                  <div className="text-meta text-ink-soft mt-1">
                    {joinSummaryItems([card.ownerName, card.moodLabel])}
                  </div>
                </ListRow>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
