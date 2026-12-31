import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { openAsModalDialog } from '@borso/shared/modal-dialog/modal-dialog';
import { useSignedInAccount } from '../../lib/queries/auth';
import type { SelfPunchVariables } from '../../lib/queries/punches';
import { useMyRegistration } from '../../lib/queries/registration.queries';
import type { RankedRunnerDto, TeamMemberDto } from '../../lib/race.types';
import type { RowSend } from '../../lib/row-send.types';
import type { LiveAction } from './live-failure.core';
import {
  initialSelfPunchState,
  nextStep,
  readValidatedLoopIndex,
  selectFailureEvent,
  selectPunchFailureKey,
  type SelfPunchState,
} from './self-punch.core';
import { type ReportFailure, sendAbout } from './send-about.utils';
import { SelfPunchBody } from './SelfPunchBodies';

const NO_RELAY_MEMBERS: readonly TeamMemberDto[] = [];

const DIALOG_CLASS =
  'pinned inset-0 m-0 flex h-full max-h-none w-full max-w-none items-end justify-center border-0 bg-scrim p-0 backdrop:bg-transparent sm:items-center';

interface SelfPunchModalProps {
  readonly runner: RankedRunnerDto;
  readonly editionSlug: string;
  readonly loopIndex: number;
  readonly punch: RowSend<SelfPunchVariables>;
  readonly onAttempt: (action: LiveAction) => void;
  readonly onRefusalChange: ReportFailure;
  readonly onClose: () => void;
}

/**
 * @Blueprint organism-state-machine
 * @BlueprintName Organism Driven By A State Machine
 * @BlueprintUsage Use for a flow with several outcomes, where each step has to name why it happened rather than only whether it worked.
 * @BlueprintDescription Holds one `useState` over the union `SelfPunchState` and never writes it directly: every change goes through `nextStep`, the pure reducer in `self-punch.core.ts`, and a rejected request becomes an event through `selectFailureEvent` before it reaches the reducer. The state's `kind` then indexes `BODY_BY_STATE`, a frozen record of body components, so adding a state without a body is a type error and the shell contains no branch.
 */

export function SelfPunchModal({
  runner,
  editionSlug,
  loopIndex,
  punch,
  onAttempt,
  onRefusalChange,
  onClose,
}: SelfPunchModalProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<SelfPunchState>(() =>
    nextStep(initialSelfPunchState, { type: 'open', runner, loopIndex }),
  );
  const [ranBySlotIndex, setRanBySlotIndex] = useState<number | null>(null);
  const signedIn = useSignedInAccount();
  const registration = useMyRegistration(editionSlug, (signedIn.data?.account ?? null) !== null);
  // eslint-disable-next-line borso/no-default-on-unread-data -- a relay runner opens this sheet from the same read, so it has answered
  const relayMembers = registration.data?.registration?.team?.members ?? NO_RELAY_MEMBERS;

  function confirmPunch(): void {
    onAttempt('punch');
    setState((current) => nextStep(current, { type: 'confirm-tap' }));
    sendAbout(onRefusalChange, {
      send: punch,
      variables: {
        editionSlug,
        runnerSlug: runner.runner.slug,
        clientLat: null,
        clientLng: null,
        clientAccuracyM: null,
        ranBySlotIndex,
      },
      about: { fact: `punch:${runner.runner.slug}`, name: runner.runner.displayName },
      selectReason: selectPunchFailureKey,
      onSent: (body) => {
        setState((current) =>
          nextStep(current, { type: 'server-success', loopIndex: readValidatedLoopIndex(body) }),
        );
      },
      onRefused: (_refusal, error) => {
        setState((current) => nextStep(current, selectFailureEvent(error)));
      },
    });
  }

  function retry(): void {
    setState((current) => nextStep(current, { type: 'retry' }));
  }

  return (
    <dialog
      ref={openAsModalDialog}
      className={DIALOG_CLASS}
      aria-label={t('self-punch.dialog-label')}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        type="button"
        className="absolute inset-0 p-0 bg-transparent border-0"
        aria-label={t('self-punch.dismiss')}
        onClick={onClose}
      />
      <div className="relative z-1 flex max-h-full w-full flex-col gap-4 *:not-[[role=radiogroup]]:shrink-0 border-2 border-ink bg-paper px-5 pt-5 pb-7 short:pt-4 short:pb-5 sideways:gap-2 sideways:pt-2 sideways:pb-2 text-ink sm:max-w-[480px]">
        <SelfPunchBody
          runner={runner}
          editionSlug={editionSlug}
          loopIndex={loopIndex}
          state={state}
          relayMembers={relayMembers}
          ranBySlotIndex={ranBySlotIndex}
          onPickRunner={setRanBySlotIndex}
          onConfirm={confirmPunch}
          onRetry={retry}
          onClose={onClose}
        />
      </div>
    </dialog>
  );
}
