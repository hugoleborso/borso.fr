import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { readInspirationRefusalBody } from '../../lib/queries/inspiration-refusal.core';
import { readSketchRefusalBody } from '../../lib/queries/sketch-refusal.core';
import { readTrackHolder } from '../../lib/queries/song-save-refusal.core';
import { selectDeletionRefusalMessage } from '../../routes/inspirations/inspirations-page.core';
import { DeezerTrackTakenSentence } from './DeezerTrackTakenNotice';

export interface RefusalReasonProps {
  readonly answer: unknown;
}

// @FollowsBlueprint molecule-presentational
export function RefusalReason({ answer }: RefusalReasonProps): JSX.Element | null {
  const { t } = useTranslation();
  const holder = readTrackHolder(answer);
  if (holder !== null) {
    return (
      <span className="block">
        <DeezerTrackTakenSentence {...holder} />
      </span>
    );
  }
  const refusal = readInspirationRefusalBody(answer);
  if (refusal === null) {
    const isSketchChanged = readSketchRefusalBody(answer) !== null;
    return isSketchChanged ? <span className="block">{t('sketch.reloaded')}</span> : null;
  }
  const { key, sketchTitles } = selectDeletionRefusalMessage(refusal);
  return <span className="block">{t(key, { sketches: sketchTitles })}</span>;
}
