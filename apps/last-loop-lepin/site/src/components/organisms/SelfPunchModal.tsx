import { buildRunnerBibLabel } from '@domain/bib-label.core';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { initialsAvatar } from '../../lib/initials.utils';
import { listPresent } from '../../lib/optional.utils';
import { useSignedInAccount } from '../../lib/queries/auth';
import { useSelfPunch } from '../../lib/queries/punches';
import { useMyRegistration } from '../../lib/queries/registration.queries';
import type { RankedRunnerDto, TeamMemberDto } from '../../lib/race.types';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { composeEditionRunnerPath } from '../../routes/route.core';
import {
  canConfirmSelfPunch,
  initialSelfPunchState,
  nextStep,
  readValidatedLoopIndex,
  selectFailureEvent,
  selectTargetLoopIndex,
  type SelfPunchState,
  type SelfPunchStateKind,
} from './self-punch.core';

const CLOSE_ICON_SIZE_PX = 24;
const VALIDATE_ICON_SIZE_PX = 22;
const VALIDATED_ICON_SIZE_PX = 52;
const ACCOUNT_PATH = '/compte';
const NO_RELAY_MEMBERS: readonly TeamMemberDto[] = [];

const DIALOG_CLASS =
  'fixed inset-0 m-0 flex h-full max-h-none w-full max-w-none items-end justify-center border-0 bg-scrim p-0 backdrop:bg-transparent sm:items-center';

// @FollowsBlueprint ref-callback-browser-api
function openAsModalDialog(dialog: HTMLDialogElement | null): () => void {
  dialog?.showModal();
  return () => dialog?.close();
}

interface SelfPunchModalProps {
  readonly runner: RankedRunnerDto;
  readonly editionSlug: string;
  readonly onClose: () => void;
}

interface BodyProps {
  readonly runner: RankedRunnerDto;
  readonly editionSlug: string;
  readonly state: SelfPunchState;
  readonly relayMembers: readonly TeamMemberDto[];
  readonly ranBySlotIndex: number | null;
  readonly onPickRunner: (slotIndex: number) => void;
  readonly onConfirm: () => void;
  readonly onRetry: () => void;
  readonly onClose: () => void;
}

function RelayRunnerPicker({ relayMembers, ranBySlotIndex, onPickRunner }: BodyProps) {
  const { t } = useTranslation();
  return (
    <fieldset className="flex flex-col gap-2 border-0 p-0 m-0">
      <legend className="mb-2 font-mono text-[12px] font-semibold uppercase tracking-[2px]">
        {t('self-punch.relay-runner-question')}
      </legend>
      {relayMembers.map((member) => (
        <label
          key={member.slotIndex}
          className="flex min-h-11 cursor-pointer items-center gap-3 border-2 border-ink bg-card px-3"
        >
          <input
            type="radio"
            name="relay-runner"
            checked={ranBySlotIndex === member.slotIndex}
            onChange={() => {
              onPickRunner(member.slotIndex);
            }}
          />
          <span>{member.displayName}</span>
        </label>
      ))}
    </fieldset>
  );
}

function PunchTicket({ runner }: { readonly runner: RankedRunnerDto }) {
  const { t } = useTranslation();
  return (
    <div className="flex border-2 border-ink bg-card">
      <div className="flex min-w-0 flex-1 flex-col px-4 py-3">
        <span className="font-display text-[56px] font-black uppercase leading-[0.92]">
          {t('self-punch.ticket-loop', { loop: selectTargetLoopIndex(runner) })}
        </span>
        <span className="truncate font-serif text-[20px] italic">{runner.runner.displayName}</span>
      </div>
      <div className="flex w-20 shrink-0 flex-col items-center justify-center gap-0.5 border-l-2 border-dashed border-ink bg-forest text-paper">
        <span className="font-display text-[30px] font-black uppercase leading-[0.92]">
          {initialsAvatar(runner.runner.displayName).initials}
        </span>
        {listPresent(runner.runner.bib).map((bib) => (
          <span key="bib" className="font-mono text-[11px] tabular-nums">
            {buildRunnerBibLabel(bib)}
          </span>
        ))}
      </div>
    </div>
  );
}

function ConfirmBody(props: BodyProps) {
  const { t } = useTranslation();
  const { runner, relayMembers, ranBySlotIndex, onConfirm, onClose } = props;
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="font-mono text-[12px] font-semibold uppercase tracking-[2px]">
          {t('self-punch.eyebrow')}
        </span>
        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center border-0 bg-transparent p-0 text-ink"
          aria-label={t('common.action.close')}
          onClick={onClose}
        >
          <Icon name="close" size={CLOSE_ICON_SIZE_PX} />
        </button>
      </div>
      <PunchTicket runner={runner} />
      <Show when={relayMembers.length > 0}>
        <RelayRunnerPicker {...props} />
      </Show>
      <button
        type="button"
        className="flex h-14 w-full items-center justify-between gap-2.5 border-2 border-ink bg-rust px-[18px] font-mono text-[15px] font-semibold uppercase tracking-[1px] text-on-rust disabled:opacity-50"
        onClick={onConfirm}
        data-testid="self-punch-confirm"
        disabled={!canConfirmSelfPunch(relayMembers, ranBySlotIndex)}
      >
        {t('self-punch.confirm-action')}
        <Icon name="check-circle" size={VALIDATE_ICON_SIZE_PX} />
      </button>
    </>
  );
}

function SendingBody() {
  const { t } = useTranslation();
  return <p>{t('self-punch.sending')}</p>;
}

function SuccessBody({ runner, editionSlug, state }: BodyProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex items-center gap-3.5">
        <span className="shrink-0 text-forest">
          <Icon name="check-circle" size={VALIDATED_ICON_SIZE_PX} />
        </span>
        <span className="font-display text-[44px] font-black uppercase leading-[0.92]">
          {t('self-punch.success', { loop: state.validatedLoopIndex ?? 0 })}
        </span>
      </div>
      <a
        href={composeEditionRunnerPath(editionSlug, runner.runner.slug)}
        className="flex h-13 w-full items-center justify-between gap-2.5 border-2 border-ink bg-card px-4 font-mono text-[14px] font-semibold uppercase tracking-[1px] text-ink no-underline"
      >
        {t('self-punch.my-sheet')}
        <Icon name="arrow-right" />
      </a>
    </>
  );
}

function AlreadyOutBody({ onClose }: BodyProps) {
  const { t } = useTranslation();
  return (
    <>
      <p>{t('self-punch.already-out')}</p>
      <Button onClick={onClose}>{t('common.action.close')}</Button>
    </>
  );
}

function InterruptedBody({ onClose }: BodyProps) {
  const { t } = useTranslation();
  return (
    <>
      <p>{t('self-punch.interrupted')}</p>
      <Button onClick={onClose}>{t('common.action.close')}</Button>
    </>
  );
}

const REJECTION_KEY_BY_REASON = {
  'race-not-started': 'self-punch.rejected.race-not-started',
  'race-finished': 'self-punch.rejected.race-finished',
  'already-punched-this-loop': 'self-punch.rejected.already-punched-this-loop',
  'runner-not-in-race': 'self-punch.rejected.runner-not-in-race',
  'not-your-bib': 'self-punch.rejected.not-your-bib',
  'ran-by-required': 'self-punch.rejected.ran-by-required',
  'ran-by-not-in-team': 'self-punch.rejected.ran-by-not-in-team',
  'sign-in-required': 'self-punch.rejected.sign-in-required',
} as const;

function RejectedBody({ state, onClose }: BodyProps) {
  const { t } = useTranslation();
  const reason = state.businessReason ?? 'runner-not-in-race';
  return (
    <>
      <p>{t(REJECTION_KEY_BY_REASON[reason])}</p>
      <div className="flex justify-end gap-2">
        <Show when={reason === 'sign-in-required'}>
          <ButtonLink variant="primary" href={ACCOUNT_PATH}>
            {t('self-punch.sign-in-action')}
          </ButtonLink>
        </Show>
        <Button onClick={onClose}>{t('common.action.close')}</Button>
      </div>
    </>
  );
}

function NoConnectionBody({ onRetry }: BodyProps) {
  const { t } = useTranslation();
  return (
    <>
      <p>{t('self-punch.no-connection')}</p>
      <Button variant="primary" onClick={onRetry}>
        {t('common.action.retry')}
      </Button>
    </>
  );
}

// @FollowsBlueprint component-lookup-table
const BODY_BY_STATE: Readonly<Record<SelfPunchStateKind, (props: BodyProps) => ReactNode>> = {
  confirm: ConfirmBody,
  'awaiting-geo': SendingBody,
  success: SuccessBody,
  'already-out': AlreadyOutBody,
  'out-of-zone': InterruptedBody,
  'permission-denied': InterruptedBody,
  timeout: InterruptedBody,
  'business-error': RejectedBody,
  'network-error': NoConnectionBody,
};

/**
 * @Blueprint organism-state-machine
 * @BlueprintName Organism Driven By A State Machine
 * @BlueprintUsage Use for a flow with several outcomes, where each step has to name why it happened rather than only whether it worked.
 * @BlueprintDescription Holds one `useState` over the union `SelfPunchState` and never writes it directly: every change goes through `nextStep`, the pure reducer in `self-punch.core.ts`, and a rejected request becomes an event through `selectFailureEvent` before it reaches the reducer. The state's `kind` then indexes `BODY_BY_STATE`, a frozen record of body components, so adding a state without a body is a type error and the shell contains no branch.
 */

export function SelfPunchModal({ runner, editionSlug, onClose }: SelfPunchModalProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<SelfPunchState>(() =>
    nextStep(initialSelfPunchState, { type: 'open', runner }),
  );
  const [ranBySlotIndex, setRanBySlotIndex] = useState<number | null>(null);
  const selfPunch = useSelfPunch();
  const signedIn = useSignedInAccount();
  const registration = useMyRegistration(editionSlug, (signedIn.data?.account ?? null) !== null);
  const relayMembers = registration.data?.registration?.team?.members ?? NO_RELAY_MEMBERS;

  function confirmPunch(): void {
    setState((current) => nextStep(current, { type: 'confirm-tap' }));
    selfPunch.mutate(
      {
        editionSlug,
        runnerSlug: runner.runner.slug,
        clientLat: null,
        clientLng: null,
        clientAccuracyM: null,
        ranBySlotIndex,
      },
      {
        onSuccess: (body: unknown) => {
          setState((current) =>
            nextStep(current, { type: 'server-success', loopIndex: readValidatedLoopIndex(body) }),
          );
        },
        onError: (error: unknown) => {
          setState((current) => nextStep(current, selectFailureEvent(error)));
        },
      },
    );
  }

  function retry(): void {
    setState((current) => nextStep(current, { type: 'retry' }));
  }

  const Body = BODY_BY_STATE[state.kind];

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
      <div className="relative z-1 flex w-full flex-col gap-4 border-2 border-ink bg-paper px-5 pt-5 pb-7 text-ink sm:max-w-[480px]">
        <Body
          runner={runner}
          editionSlug={editionSlug}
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
