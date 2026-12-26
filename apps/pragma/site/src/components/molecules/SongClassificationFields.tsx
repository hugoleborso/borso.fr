/** @Feature songs */

import { SONG_ORIGINS, type SongOrigin } from '@domain/song-origin.core';
import { SONG_STATUSES, type SongStatus } from '@domain/song-status.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { SONG_ORIGIN_LABEL_KEY, SONG_STATUS_LABEL_KEY } from '../../routes/catalog/song-draft.core';
import { EnumSelectField } from './EnumSelectField';

export interface SongClassificationFieldsProps {
  readonly labelClassName: string;
  readonly status: SongStatus;
  readonly origin: SongOrigin;
  readonly onStatusChange: (status: SongStatus) => void;
  readonly onOriginChange: (origin: SongOrigin) => void;
}

// @FollowsBlueprint molecule-presentational
export function SongClassificationFields(props: SongClassificationFieldsProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="grid shrink-0 grid-cols-2 gap-3">
      <div className="flex min-w-0 flex-col gap-1.5 low-phone:gap-0.5">
        <EnumSelectField
          id="song-status"
          label={t('catalog.status')}
          labelClassName={props.labelClassName}
          value={props.status}
          options={SONG_STATUSES}
          labelOf={(status) => t(SONG_STATUS_LABEL_KEY[status])}
          onChange={props.onStatusChange}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5 low-phone:gap-0.5">
        <EnumSelectField
          id="song-origin"
          label={t('catalog.origin')}
          labelClassName={props.labelClassName}
          value={props.origin}
          options={SONG_ORIGINS}
          labelOf={(origin) => t(SONG_ORIGIN_LABEL_KEY[origin])}
          onChange={props.onOriginChange}
        />
      </div>
    </div>
  );
}
