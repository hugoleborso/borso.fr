import { buildRunnerBibLabel } from '@domain/bib-label.core';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { initialsAvatar } from '../../lib/initials.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import type { RankedRunnerDto, TeamMemberDto } from '../../lib/race.types';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import {
  canConfirmSelfPunch,
  type SelfPunchState,
  type SelfPunchStateKind,
} from './self-punch.core';

const CLOSE_ICON_SIZE_PX = 24;
const VALIDATE_ICON_SIZE_PX = 22;
const VALIDATED_ICON_SIZE_PX = 52;
const ACCOUNT_PATH = '/compte';
const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'text-[20px]',
  long: 'text-[14px] lg:text-[20px]',
};

// @FollowsBlueprint organism-presentational
export interface BodyProps {
  readonly runner: RankedRunnerDto;
  readonly editionSlug: string;
  readonly loopIndex: number;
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
    <div
      role="radiogroup"
      aria-label={t('self-punch.relay-runner-question')}
      className="flex min-h-24 shrink flex-col gap-2"
    >
      <p className="m-0 shrink-0 font-mono text-[12px] font-semibold uppercase tracking-[2px]">
        {t('self-punch.relay-runner-question')}
      </p>
      <ul
        // eslint-disable-next-line borso/no-vertical-scroll-container -- The runners of the team are the one list of this sheet.
        className="m-0 grid min-h-0 list-none auto-rows-max grid-cols-[minmax(0,1fr)] gap-2 overflow-y-auto p-0 sideways:grid-cols-2"
      >
        {relayMembers.map((member) => (
          <li key={member.slotIndex} className="min-w-0">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 border-2 border-ink bg-card px-3">
              <input
                type="radio"
                name="relay-runner"
                checked={ranBySlotIndex === member.slotIndex}
                onChange={() => {
                  onPickRunner(member.slotIndex);
                }}
              />
              <span className="min-w-0 [overflow-wrap:anywhere]">{member.displayName}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface PunchTicketProps {
  readonly runner: RankedRunnerDto;
  readonly loopIndex: number;
}

function PunchTicket({ runner, loopIndex }: PunchTicketProps) {
  const { t } = useTranslation();
  return (
    <div className="flex border-2 border-ink bg-card">
      <div className="flex min-w-0 flex-1 flex-col px-4 py-3">
        <span className="font-display text-[56px] max-[374px]:text-[40px] sideways:text-[34px] font-black uppercase leading-[0.92]">
          {t('self-punch.ticket-loop', { loop: loopIndex })}
        </span>
        <span
          className={clsx(
            'break-words font-serif leading-tight italic',
            NAME_CLASS_BY_SIZE[selectNameSize(runner.runner.displayName)],
          )}
        >
          {runner.runner.displayName}
        </span>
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
  const { runner, loopIndex, relayMembers, ranBySlotIndex, onConfirm, onClose } = props;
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
      <PunchTicket runner={runner} loopIndex={loopIndex} />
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

function AlreadyPunchedBody({ runner, loopIndex, onClose }: BodyProps) {
  const { t } = useTranslation();
  return (
    <>
      <PunchTicket runner={runner} loopIndex={loopIndex} />
      <p role="status" className="m-0">
        {t('self-punch.already-punched', { loop: loopIndex })}
      </p>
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
  'already-punched': AlreadyPunchedBody,
  'awaiting-geo': SendingBody,
  success: SuccessBody,
  'already-out': AlreadyOutBody,
  'out-of-zone': InterruptedBody,
  'permission-denied': InterruptedBody,
  timeout: InterruptedBody,
  'business-error': RejectedBody,
  'network-error': NoConnectionBody,
};

export function SelfPunchBody(props: BodyProps) {
  const Body = BODY_BY_STATE[props.state.kind];
  return <Body {...props} />;
}
