/** @Feature setlists */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { SceneHeadline } from '../../routes/setlists/setlist-scene.core';
import { Icon } from '../atoms/Icon';
import { RecordName } from '../atoms/RecordName';

export interface SceneFactsProps {
  readonly headline: SceneHeadline;
}

// @FollowsBlueprint molecule-presentational
export function SceneFacts({ headline }: SceneFactsProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-stage-ink-dim m-0 mt-1">
      {headline.artist === '' ? null : (
        <RecordName
          name={headline.artist}
          isInList={false}
          className="phone-landscape:line-clamp-1"
        />
      )}
      {headline.tonalityLabel === null ? null : (
        <span className="font-mono text-stage-ink">{headline.tonalityLabel}</span>
      )}
      {headline.capo === null ? null : (
        <span className="font-mono">{t('scene.capo', { fret: headline.capo })}</span>
      )}
      {headline.energy === null ? null : (
        <span className="inline-flex items-center gap-1">
          <Icon name="bolt" size="sm" />
          {headline.energy}
        </span>
      )}
    </p>
  );
}
