import clsx from 'clsx';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LatLngDto } from '../../lib/race.types';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { BASEMAP_IDS, type BasemapId, selectThumbnailUrl } from './basemap.utils';

interface BasemapSwitcherProps {
  readonly selected: BasemapId;
  readonly center: LatLngDto;
  readonly onSelect: (basemap: BasemapId) => void;
}

const LABEL_KEY_BY_BASEMAP = {
  topo: 'course-map.basemap-topo',
  photo: 'course-map.basemap-photo',
  plan: 'course-map.basemap-plan',
} as const;

const THUMBNAIL_FRAME_CLASS = 'block w-[52px] h-[52px] overflow-hidden border-2 bg-bg';

const THUMBNAIL_BORDER_CLASS_BY_STATE = {
  selected: 'border-accent',
  idle: 'border-ink',
} as const;

const TOPO_SWATCH_CLASS =
  'block w-full h-full bg-[repeating-radial-gradient(circle_at_30%_70%,transparent_0_5px,var(--color-contour-major)_5px_6.5px)]';

function BasemapThumbnail({ basemap, center }: { basemap: BasemapId; center: LatLngDto }) {
  const thumbnailUrl = selectThumbnailUrl(basemap, center);
  return (
    <>
      <Show when={thumbnailUrl === null}>
        <span aria-hidden="true" className={TOPO_SWATCH_CLASS} />
      </Show>
      {[thumbnailUrl].flatMap((url) =>
        url === null
          ? []
          : [
              <img
                key={url}
                src={url}
                alt=""
                width={52}
                height={52}
                loading="lazy"
                className="block w-full h-full object-cover"
              />,
            ],
      )}
    </>
  );
}

// @FollowsBlueprint organism-presentational
export function BasemapSwitcher({ selected, center, onSelect }: BasemapSwitcherProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const choicesId = useId();
  return (
    <div className="absolute top-2 right-2 z-1002 flex flex-col items-end gap-2">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={choicesId}
        aria-label={t('course-map.basemap')}
        title={t('course-map.basemap')}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
        className="inline-flex items-center justify-center w-11 h-11 border-2 border-ink bg-bg-elev text-ink"
      >
        <Icon name="layers" />
      </button>
      <Show when={isOpen}>
        <div
          id={choicesId}
          role="group"
          aria-label={t('course-map.basemap')}
          className="flex gap-2.5 p-2.5 border-2 border-ink bg-bg-elev"
        >
          {BASEMAP_IDS.map((basemap) => (
            <button
              key={basemap}
              type="button"
              aria-pressed={basemap === selected}
              onClick={() => {
                onSelect(basemap);
                setIsOpen(false);
              }}
              className="flex flex-col items-center gap-1 min-w-11 text-ink"
            >
              <span
                className={clsx(
                  THUMBNAIL_FRAME_CLASS,
                  THUMBNAIL_BORDER_CLASS_BY_STATE[basemap === selected ? 'selected' : 'idle'],
                )}
              >
                <BasemapThumbnail basemap={basemap} center={center} />
              </span>
              <span className="font-mono text-[11px] font-semibold uppercase">
                {t(LABEL_KEY_BY_BASEMAP[basemap])}
              </span>
            </button>
          ))}
        </div>
      </Show>
    </div>
  );
}
