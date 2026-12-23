/** @Feature practice-mode */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { ReadableText } from '../molecules/ReadableText';

export interface PracticeNextSongProps {
  readonly songLine: string;
}

// @FollowsBlueprint organism-presentational
export function PracticeNextSong({ songLine }: PracticeNextSongProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <ReadableText
      name={t('practice.nextSong')}
      text={t('practice.next', { song: songLine })}
      fit="one-line-when-short"
      className="shrink-0 text-meta text-ink-soft"
    />
  );
}
