import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import type { PunchTileFilter } from './punch-panel.core';

const TILE_FILTERS: readonly PunchTileFilter[] = ['to-punch', 'punched'];

const FILTER_BUTTON_CLASS =
  'min-h-11 flex-1 border-2 border-ink font-mono text-[12px] font-semibold uppercase tracking-[1px]';

const FILTER_BUTTON_CLASS_BY_FILTER: Readonly<Record<PunchTileFilter, string>> = {
  'to-punch': 'bg-rust text-white',
  punched: 'bg-forest text-paper',
};

const FILTER_LABEL_KEY = {
  'to-punch': 'admin.punch.filter-to-punch',
  punched: 'admin.punch.filter-punched',
} as const satisfies Readonly<Record<PunchTileFilter, string>>;

interface PunchTileFilterChipsProps {
  readonly selected: PunchTileFilter;
  readonly countByFilter: Readonly<Record<PunchTileFilter, number>>;
  readonly onSelect: (filter: PunchTileFilter) => void;
}

// @FollowsBlueprint organism-presentational
export function PunchTileFilterChips({
  selected,
  countByFilter,
  onSelect,
}: PunchTileFilterChipsProps) {
  const { t } = useTranslation();
  return (
    <div className="flex gap-2">
      {TILE_FILTERS.map((candidate) => (
        <button
          type="button"
          key={candidate}
          aria-pressed={selected === candidate}
          className={clsx(
            FILTER_BUTTON_CLASS,
            selected === candidate
              ? FILTER_BUTTON_CLASS_BY_FILTER[candidate]
              : 'bg-bg-elev text-ink',
          )}
          onClick={() => {
            onSelect(candidate);
          }}
        >
          {t(FILTER_LABEL_KEY[candidate], { total: countByFilter[candidate] })}
        </button>
      ))}
    </div>
  );
}
