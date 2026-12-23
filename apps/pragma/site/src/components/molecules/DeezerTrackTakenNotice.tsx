/** @Feature songs */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon';
import type { TakenDeezerTrack, TrackHolder } from '../../lib/queries/song-save-refusal.core';
import { useFailureSaid } from './failure-said.hook';

interface DeezerTrackTakenNoticeProps {
  readonly takenTrack: TakenDeezerTrack;
}

export function DeezerTrackTakenSentence({ songId, songTitle }: TrackHolder): JSX.Element {
  const { t } = useTranslation();
  return (
    <>
      {t('catalog.deezerTrackTaken')}{' '}
      <Link to={`/catalog/${songId}`} className="underline font-medium">
        {songTitle}
      </Link>
    </>
  );
}

export function DeezerTrackTakenNotice({ takenTrack }: DeezerTrackTakenNoticeProps): JSX.Element {
  const sentence = useFailureSaid(takenTrack.error);
  return (
    <p
      ref={sentence}
      className="text-danger text-meta border border-danger/40 rounded-md px-3 py-2 flex flex-wrap items-center gap-2"
      role="alert"
    >
      <Icon name="warn" size="sm" />
      <DeezerTrackTakenSentence songId={takenTrack.songId} songTitle={takenTrack.songTitle} />
    </p>
  );
}
