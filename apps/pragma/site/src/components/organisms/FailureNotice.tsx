/** @Feature shell */

import { useQueryClient } from '@tanstack/react-query';
import { type JSX, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import {
  dismissBandRefusal,
  noteBandRefusalShown,
  sendBandRefusalAgain,
} from '../../lib/band/band.setup';
import type { FailedReadKey } from '../../lib/failure-notice.core';
import {
  failureNoticeOf,
  hasSceneNotice,
  readToldRefusals,
  standInForPageNotice,
  subscribeFailures,
} from '../../lib/failure-notice.store';
import {
  reserveRoomForFailureNotice,
  reserveRoomForSceneNotice,
} from '../../lib/page-header-room.adapter';
import { wasNewVersionNoted, subscribeNewVersion } from '../../lib/new-version.store';
import { reload } from '../../lib/recovery.adapter';
import { Button } from '../atoms/Button';
import { IconButton } from '../atoms/IconButton';
import { RefusedChanges } from '../molecules/RefusedChanges';
import { type FailurePlace, isFailureStripShown, selectFailedReadExit } from './failure-strip.core';

export interface FailureNoticeProps {
  readonly place?: FailurePlace;
}

const LINE_CLASS = 'm-0 min-w-0 flex-1 py-2 low-phone:py-1';

const LOOK_BY_PLACE = {
  'over-page': {
    className: 'pinned inset-x-0 top-0 z-55',
    keepRoom: reserveRoomForFailureNotice,
    takePlace: null,
  },
  'in-scene': {
    className: 'relative z-55 shrink-0',
    keepRoom: reserveRoomForSceneNotice,
    takePlace: standInForPageNotice,
  },
} as const satisfies Readonly<Record<FailurePlace, object>>;

interface FailedReadProps {
  readonly failedReadKey: FailedReadKey;
  readonly onReadAgain: () => void;
}

const NEW_VERSION_KEY = 'common.newVersion';

function FailedRead({ failedReadKey, onReadAgain }: FailedReadProps): JSX.Element {
  const { t } = useTranslation();
  const exitKey = selectFailedReadExit(failedReadKey);
  return (
    <div className="flex items-center gap-2 pr-1 pl-4">
      <p role="alert" className={LINE_CLASS}>
        {t(failedReadKey)}
      </p>
      {exitKey === null ? null : (
        <Button
          variant="quiet"
          size="sm"
          icon="refresh"
          onClick={failedReadKey === NEW_VERSION_KEY ? reload : onReadAgain}
        >
          {t(exitKey)}
        </Button>
      )}
    </div>
  );
}

// @FollowsBlueprint organism-query-owning
export function FailureNotice({ place = 'over-page' }: FailureNoticeProps): JSX.Element {
  const { t } = useTranslation();
  const notice = failureNoticeOf(useQueryClient());
  const isNewVersionOut = useSyncExternalStore(subscribeNewVersion, wasNewVersionNoted);
  const unreadKey = useSyncExternalStore(subscribeFailures, notice.readFailedRead);
  const failedReadKey = isNewVersionOut ? NEW_VERSION_KEY : unreadKey;
  const failedChangeKey = useSyncExternalStore(subscribeFailures, notice.readFailedChange);
  const refused = useSyncExternalStore(subscribeFailures, readToldRefusals);
  const isSceneTelling = useSyncExternalStore(subscribeFailures, hasSceneNotice);
  const isStripShown = isFailureStripShown({
    place,
    isSceneTelling,
    failedReadKey,
    failedChangeKey,
    refusedCount: refused.length,
  });
  const look = LOOK_BY_PLACE[place];
  return (
    <div
      ref={look.takePlace}
      data-react-aria-top-layer="true"
      data-failure-notice
      className={look.className}
    >
      {isStripShown ? (
        <div
          data-top-strip
          ref={look.keepRoom}
          className="flex flex-col border-b border-rule bg-danger-soft pt-[env(safe-area-inset-top)] text-meta text-danger low-phone:text-label"
        >
          {failedReadKey === null ? null : (
            <FailedRead failedReadKey={failedReadKey} onReadAgain={notice.readAgain} />
          )}
          <RefusedChanges
            refused={refused}
            onSendAgain={sendBandRefusalAgain}
            onDismiss={dismissBandRefusal}
            onShown={noteBandRefusalShown}
          />
          {failedChangeKey === null ? null : (
            <div className="flex items-center gap-2 pr-1 pl-4">
              <p role="alert" className={LINE_CLASS}>
                {t(failedChangeKey)}
              </p>
              <IconButton
                icon="close"
                label={t('common.closeFailure')}
                onClick={notice.dismissFailedChanges}
              />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
