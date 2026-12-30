/** @Feature shell */

import { useQueryClient } from '@tanstack/react-query';
import { type JSX, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import {
  dismissBandRefusal,
  noteBandRefusalShown,
  sendBandRefusalAgain,
} from '../../lib/band/band.setup';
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
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import { RefusedChanges } from '../molecules/RefusedChanges';
import { type FailurePlace, isFailureStripShown } from './failure-strip.core';

export interface FailureNoticeProps {
  readonly place?: FailurePlace;
}

const LINE_CLASS = 'm-0 min-w-0 flex-1 py-2 low-phone:py-1';

const LOOK_BY_PLACE = {
  'over-page': {
    className: 'fixed inset-x-0 top-0 z-55',
    keepRoom: reserveRoomForFailureNotice,
    takePlace: null,
  },
  'in-scene': {
    className: 'relative z-55 shrink-0',
    keepRoom: reserveRoomForSceneNotice,
    takePlace: standInForPageNotice,
  },
} as const satisfies Readonly<Record<FailurePlace, object>>;

// @FollowsBlueprint organism-query-owning
export function FailureNotice({ place = 'over-page' }: FailureNoticeProps): JSX.Element {
  const { t } = useTranslation();
  const notice = failureNoticeOf(useQueryClient());
  const failedReadKey = useSyncExternalStore(subscribeFailures, notice.readFailedRead);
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
            <p role="alert" className={composeClassName(LINE_CLASS, 'px-4')}>
              {t(failedReadKey)}
            </p>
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
