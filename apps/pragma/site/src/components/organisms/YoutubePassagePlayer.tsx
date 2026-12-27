/** @Feature inspirations */

import { buildYoutubeWatchUrl } from '@domain/inspiration.core';
import { type JSX, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { attachPassagePlayer, type PassagePlayerControl } from '../../lib/youtube-player.adapter';
import { ButtonAnchor } from '../atoms/ButtonAnchor';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';

const WRAPPER_CLASS = {
  full: 'flex flex-col items-start gap-2',
  compact: 'relative',
} as const;
const BLOCKED_LINK_CLASS = {
  full: undefined,
  compact: 'absolute bottom-2 left-2 bg-leaf',
} as const;

export interface YoutubePassagePlayerProps {
  readonly title: string;
  readonly videoId: string;
  readonly startSeconds: number;
  readonly endSeconds: number | null;
  readonly isAutoplayed: boolean;
  readonly isCompact?: boolean;
  readonly onControl: (control: PassagePlayerControl) => void;
}

// @FollowsBlueprint organism-imperative-bridge
export function YoutubePassagePlayer({
  title,
  videoId,
  startSeconds,
  endSeconds,
  isAutoplayed,
  isCompact = false,
  onControl,
}: YoutubePassagePlayerProps): JSX.Element {
  const { t } = useTranslation();
  const layout = isCompact ? 'compact' : 'full';
  const [isBlocked, setIsBlocked] = useState(false);
  const attachPlayer = useCallback(
    (element: HTMLDivElement | null) =>
      attachPassagePlayer(
        element,
        { videoId, startSeconds, endSeconds, isAutoplayed },
        { onBlocked: () => setIsBlocked(true), onControl },
      ),
    [videoId, startSeconds, endSeconds, isAutoplayed, onControl],
  );

  return (
    <div className={WRAPPER_CLASS[layout]}>
      <div
        ref={attachPlayer}
        role="region"
        aria-label={t('inspirations.player.title', { title })}
        data-video-id={videoId}
        data-start-seconds={startSeconds}
        data-end-seconds={endSeconds ?? undefined}
        className={composeClassName(
          'aspect-video w-full overflow-hidden rounded-md bg-ink',
          isCompact && 'max-h-44 low-phone:max-h-30 low-phone-with-strip:max-h-24',
        )}
      />
      {isBlocked ? (
        <ButtonAnchor
          href={buildYoutubeWatchUrl(videoId, startSeconds)}
          mark={<Icon name="external" />}
          size="sm"
          className={BLOCKED_LINK_CLASS[layout]}
        >
          {t('inspirations.player.openOnYoutube')}
        </ButtonAnchor>
      ) : null}
    </div>
  );
}
