import { type ReactNode, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { Toast } from '../molecules/Toast';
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
  'pinned inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] [body:has([data-docked-composer])_&]:bottom-[calc(8.5rem+max(8px,env(safe-area-inset-bottom)))] [body:has([data-bottom-buttons])_&]:bottom-auto [body:has([data-bottom-buttons])_&]:top-[calc(4rem+env(safe-area-inset-top))]';

const DIALOG_PLACE_CLASS_NAME =
  'sticky top-0 order-first shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2';

// @FollowsBlueprint organism-query-owning
export function ToastViewport(): ReactNode {
  const { t } = useTranslation();
  const toast = useShownToast();
  const dialogMakingPageInert = useSyncExternalStore(subscribeToModalDialogs, readTopModalDialog);
  const failureHost = isFailureToast(toast) ? dialogMakingPageInert : null;
  const viewport = (
    <div
      aria-live="polite"
      className={composeClassName(
        'z-50 px-4 pointer-events-none',
        failureHost === null ? PAGE_PLACE_CLASS_NAME : DIALOG_PLACE_CLASS_NAME,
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
  return failureHost === null ? viewport : createPortal(viewport, failureHost);
}
