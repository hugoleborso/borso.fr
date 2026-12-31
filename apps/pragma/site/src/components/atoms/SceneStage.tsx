/** @Feature songs */

import {
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useRef,
} from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { openSceneOnAttach } from '../../lib/scene-dialog.adapter';
import { isEventFromItself } from '../../lib/scene-stage.utils';

export interface SceneStageProps {
  readonly label: string;
  readonly onClose: () => void;
  readonly onKeyDown?: (event: KeyboardEvent<HTMLDialogElement>) => void;
  readonly children: ReactNode;
}

const STAGE_CLASS =
  'pinned inset-0 z-50 m-0 w-screen h-dvh max-w-none max-h-none border-0 bg-stage-bg ' +
  // eslint-disable-next-line borso/no-vertical-scroll-container -- a screen too low for the header of a song scrolls the stage, whose bar stays in place
  'text-stage-ink overflow-x-hidden overflow-y-auto overscroll-contain p-0 flex flex-col';

// @FollowsBlueprint atom-plain
export function SceneStage({ label, onClose, onKeyDown, children }: SceneStageProps): JSX.Element {
  const stage = useRef<HTMLDialogElement | null>(null);
  const attachStage = useCallback((dialog: HTMLDialogElement | null) => {
    stage.current = dialog;
    openSceneOnAttach(dialog);
  }, []);
  const getOverlayContainer = useCallback(() => stage.current, []);
  const leaveOnOwnClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    const isStageClosing = isEventFromItself(event.target, event.currentTarget);
    if (isStageClosing) onClose();
  };
  return (
    // eslint-disable-next-line borso/no-raw-interactive-element -- the scene view is a full-screen stage, not a sheet: no grabber, no title bar, its own dark tokens and its own transport, opened through openSceneOnAttach
    <dialog
      ref={attachStage}
      onClose={leaveOnOwnClose}
      onKeyDown={onKeyDown}
      aria-label={label}
      tabIndex={-1}
      className={STAGE_CLASS}
    >
      <UNSAFE_PortalProvider getContainer={getOverlayContainer}>{children}</UNSAFE_PortalProvider>
    </dialog>
  );
}
