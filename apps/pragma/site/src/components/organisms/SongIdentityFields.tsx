/** @Feature songs */

import type { JSX } from 'react';
import {
  applyExternalIdentityToDraft,
  applyExternalPickToDraft,
  applySourceTracksToDraft,
  type SongDraftState,
} from '../../routes/catalog/song-draft.core';
import { FIELD_LABEL_CLASS } from '../atoms/LabelledField';
import { SongClassificationFields } from '../molecules/SongClassificationFields';
import { SongNameFields } from '../molecules/SongNameFields';
import { SongDeleteAction } from './SongDeleteAction';
import { SongSearch } from './SongSearch';
import { SongSourceTracksField } from './SongSourceTracksField';

export interface SongIdentityFieldsProps {
  readonly draft: SongDraftState;
  readonly isNew: boolean;
  readonly onChange: (next: SongDraftState) => void;
  readonly onDelete: (() => void) | null;
}

const TAB_BAR_ROOM_CLASS =
  'h-[calc(3.5rem+env(safe-area-inset-bottom))] shrink-0 lg:hidden stage-landscape:hidden';

// @FollowsBlueprint organism-presentational
export function SongIdentityFields({
  draft,
  isNew,
  onChange,
  onDelete,
}: SongIdentityFieldsProps): JSX.Element {
  const applyPick = isNew ? applyExternalPickToDraft : applyExternalIdentityToDraft;
  const hasSourceTracks = draft.sourceTracks.length > 0;
  return (
    <>
      {hasSourceTracks ? null : (
        <SongSearch layout="dropdown" onPick={(hit) => onChange(applyPick(draft, hit))} />
      )}
      <SongNameFields
        title={draft.title}
        artist={draft.artist}
        onTitleChange={(title) => onChange({ ...draft, title })}
        onArtistChange={(artist) => onChange({ ...draft, artist })}
      />
      <SongClassificationFields
        labelClassName={FIELD_LABEL_CLASS}
        status={draft.status}
        origin={draft.origin}
        onStatusChange={(status) => onChange({ ...draft, status })}
        onOriginChange={(origin) => onChange({ ...draft, origin })}
      />
      <SongSourceTracksField
        value={draft}
        onChange={(next) => onChange(applySourceTracksToDraft(draft, next))}
      />
      {onDelete === null ? null : <SongDeleteAction onDelete={onDelete} />}
      <div aria-hidden="true" data-bottom-room className={TAB_BAR_ROOM_CLASS} />
    </>
  );
}
