/** @Feature practice-mode */

import type { CoverTile } from '@domain/source-track.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { RecordName } from '../atoms/RecordName';
import { PageTitle } from '../atoms/PageTitle';
import { RoundAction } from '../atoms/RoundAction';
import { LineupSlots } from '../molecules/LineupSlots';
import { ReadableText } from '../molecules/ReadableText';
import type { LineupColumnView } from '../molecules/lineup-slots.core';
import { SongCover } from '../molecules/SongCover';
import { selectTitleSize, type TitleSize } from '../../lib/title-size.utils';

export interface PracticeCurrentSongProps {
  readonly title: string;
  readonly artist: string;
  readonly deezerAlbumId: string | null;
  readonly sourceTracks: readonly CoverTile[];
  readonly keyLabel: string | null;
  readonly capo: number | null;
  readonly lineupColumn: LineupColumnView;
  readonly note: string;
  readonly transitionNote: string;
  readonly chordsTo: string;
  readonly onOpenNote: () => void;
}

const LOW_SCREEN_TITLE_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'short-screen:text-title',
  long: 'short-screen:text-body short-screen:leading-tight',
  longest: '',
};
const DETAIL_SEPARATOR = ' · ';
const NOTES_CLASS =
  'flex flex-col gap-2 empty:hidden sm:gap-3 compact-screen:grid ' +
  'compact-screen:auto-cols-fr compact-screen:grid-flow-col';

// @FollowsBlueprint organism-presentational
export function PracticeCurrentSong(props: PracticeCurrentSongProps): JSX.Element {
  const { t } = useTranslation();
  const keyParts = [
    props.keyLabel,
    props.capo === null ? null : t('setlist.capoValue', { capo: props.capo }),
  ].filter((part) => part !== null);
  return (
    <section
      className="flex shrink-0 flex-col gap-2 sm:gap-3 short-screen:gap-1"
      aria-label={props.title}
    >
      <div className="flex items-center gap-3">
        <SongCover
          title={props.title}
          deezerAlbumId={props.deezerAlbumId}
          sourceTracks={props.sourceTracks}
          size="sheet"
          className="short-screen:size-14"
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <PageTitle
            title={props.title}
            className={LOW_SCREEN_TITLE_CLASS_BY_SIZE[selectTitleSize(props.title)]}
          />
          <p className="m-0 break-words text-meta text-ink-soft">
            <RecordName name={props.artist} isInList={false} className="inline" />
            {keyParts.length === 0 ? null : (
              <span className="ml-2 inline-block font-mono text-ink">
                {keyParts.join(DETAIL_SEPARATOR)}
              </span>
            )}
          </p>
        </div>
      </div>
      <LineupSlots column={props.lineupColumn} />
      <div className={NOTES_CLASS}>
        {props.note.length === 0 ? null : (
          <ReadableText
            name={t('practice.note')}
            text={props.note}
            fit="one-line-when-short"
            className="font-display text-body leading-snug text-ink italic"
          />
        )}
        {props.transitionNote.length === 0 ? null : (
          <ReadableText
            name={t('setlist.transitionCommentTitle')}
            text={t('practice.towardsNext', { note: props.transitionNote })}
            fit="one-line-when-short"
            className="font-display text-meta text-pencil italic"
          />
        )}
      </div>
      <div className="flex items-start gap-6">
        <RoundAction kind="link" icon="text" label={t('practice.chords')} to={props.chordsTo} />
        <RoundAction
          kind="button"
          icon="edit"
          label={t('practice.note')}
          onPress={props.onOpenNote}
        />
      </div>
    </section>
  );
}
