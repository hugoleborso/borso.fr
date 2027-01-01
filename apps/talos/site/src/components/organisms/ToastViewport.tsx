import { type ReactNode, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { Toast } from '../molecules/Toast';
import { readMessageSpot, subscribeToMessageSpots } from '../../lib/message-spot.adapter';
import { readTopModalDialog, subscribeToModalDialogs } from '../../lib/modal-dialog.adapter';
import { isFailureToast, type ToastAction } from '../../lib/toast.core';
import { dismissToast, useShownToast } from '../../lib/toast.hook';

function dismissingFirst(action: ToastAction): ToastAction {
  return {
    label: action.label,
    onAction: () => {
      dismissToast();
      action.onAction();
    },
  };
}

const PAGE_PLACE_CLASS_NAME =
  // eslint-disable-next-line borso/fixed-is-pinned -- tells what just happened, typing or not
  'pinned inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] [body:has([data-docked-composer])_&]:bottom-[calc(8.5rem+max(8px,env(safe-area-inset-bottom)))]';

const DIALOG_PLACE_CLASS_NAME =
  'sticky top-0 order-first shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2';

const SPOT_PLACE_CLASS_NAME = 'absolute inset-x-0 bottom-2 px-0';

// @FollowsBlueprint organism-query-owning
export function ToastViewport(): ReactNode {
  const { t } = useTranslation();
  const toast = useShownToast();
  const dialogMakingPageInert = useSyncExternalStore(subscribeToModalDialogs, readTopModalDialog);
  const messageSpot = useSyncExternalStore(subscribeToMessageSpots, readMessageSpot);
  const failureHost = isFailureToast(toast) ? dialogMakingPageInert : null;
  const host = failureHost ?? messageSpot;
  const pagePlace = messageSpot === null ? PAGE_PLACE_CLASS_NAME : SPOT_PLACE_CLASS_NAME;
  const viewport = (
    <div
      aria-live="polite"
      className={composeClassName(
        'z-50 px-4 pointer-events-none',
        failureHost === null ? pagePlace : DIALOG_PLACE_CLASS_NAME,
      )}
    >
      <div data-floats-over="" className="max-w-[560px] mx-auto pointer-events-auto">
        {toast === null ? null : (
          <Toast
            key={toast.id}
            tone={toast.tone}
            message={toast.message}
            action={toast.action === undefined ? undefined : dismissingFirst(toast.action)}
            closeLabel={t('toast.close')}
            onClose={dismissToast}
          />
        )}
      </div>
    </div>
  );
  return host === null ? viewport : createPortal(viewport, host);
}
