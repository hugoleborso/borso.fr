import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { buttonVariants } from '../atoms/button.variants';
import { Button } from '../atoms/Button';
import { CenteredScreen } from '../atoms/CenteredScreen';
import { Notice } from '../atoms/Notice';
import { Spinner } from '../atoms/Spinner';
import { ApiError } from '../../lib/api.client';
import { followLinkOnAttach } from '../../lib/departure.adapter';
import { useApproveConsent, useConsentOptions } from '../../lib/queries/consent.queries';
import type { ParseKeys } from 'i18next';
import {
  type ApprovalFailure,
  readAuthorizationQuery,
  selectApprovalErrorKey,
  selectConsentView,
  selectRefusalKey,
} from './consent-panel.core';

interface ReadyProps {
  readonly clientName: string;
  readonly refusalRedirect: string;
  readonly isApproving: boolean;
  readonly failureKey: ParseKeys | undefined;
  readonly onAllow: () => void;
}

function readFailureStatus(error: unknown): number | null {
  return error instanceof ApiError ? error.status : null;
}

function readApprovalFailure(error: unknown): ApprovalFailure {
  if (error instanceof ApiError) return error.status;
  return error instanceof TypeError ? 'unreachable' : 'passkey-cancelled';
}

function Loading(): JSX.Element {
  const { t } = useTranslation();
  return <Spinner label={t('common.loading')} />;
}

function Refused({ messageKey }: { readonly messageKey: ParseKeys }): JSX.Element {
  const { t } = useTranslation();
  return <Notice tone="danger">{t(messageKey)}</Notice>;
}

function Unreachable({
  isRetrying,
  onRetry,
}: {
  readonly isRetrying: boolean;
  readonly onRetry: () => void;
}): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      <Notice tone="danger">{t('consent.unreachable')}</Notice>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={isRetrying}
        onClick={onRetry}
      >
        {t('common.retry')}
      </Button>
    </div>
  );
}

function Leaving({
  clientName,
  redirectTo,
}: {
  readonly clientName: string;
  readonly redirectTo: string;
}): JSX.Element {
  const { t } = useTranslation();
  return (
    <a
      ref={followLinkOnAttach}
      href={redirectTo}
      className="text-body text-ink-soft text-center break-words"
    >
      {t('consent.leaving', { clientName })}
    </a>
  );
}

function Ready({
  clientName,
  refusalRedirect,
  isApproving,
  failureKey,
  onAllow,
}: ReadyProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-body text-ink break-words">{t('consent.question', { clientName })}</p>
      <p className="m-0 text-body-sm text-ink-muted">{t('consent.scope')}</p>
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <Button
          variant="primary"
          size="lg"
          className="w-full sm:flex-1"
          disabled={isApproving}
          onClick={onAllow}
        >
          {t('consent.allow')}
        </Button>
        <a
          href={refusalRedirect}
          className={buttonVariants({
            variant: 'quiet',
            size: 'lg',
            className: 'w-full sm:flex-1',
          })}
        >
          {t('consent.deny')}
        </a>
      </div>
      {failureKey === undefined ? null : <Notice tone="danger">{t(failureKey)}</Notice>}
    </div>
  );
}

export interface ConsentPanelProps {
  readonly search: string;
}

// @FollowsBlueprint organism-query-owning
export function ConsentPanel({ search }: ConsentPanelProps): JSX.Element {
  const { t } = useTranslation();
  const authorization = readAuthorizationQuery(search);
  const refusalKey = selectRefusalKey(search);
  const options = useConsentOptions(authorization, refusalKey === null);
  const approve = useApproveConsent();
  const clientName = options.data?.clientName ?? '';
  const view = selectConsentView({
    isRefused: refusalKey !== null,
    isPending: options.isPending,
    failureStatus: options.isError ? readFailureStatus(options.error) : undefined,
    isApproved: approve.isSuccess,
  });
  const views = {
    refused: <Refused messageKey={refusalKey ?? 'consent.invalid'} />,
    loading: <Loading />,
    invalid: <Refused messageKey="consent.invalid" />,
    unreachable: (
      <Unreachable isRetrying={options.isFetching} onRetry={() => void options.refetch()} />
    ),
    ready: (
      <Ready
        clientName={clientName}
        refusalRedirect={options.data?.refusalRedirect ?? ''}
        isApproving={approve.isPending || options.isFetching}
        failureKey={
          approve.isError ? selectApprovalErrorKey(readApprovalFailure(approve.error)) : undefined
        }
        onAllow={() => approve.mutate({ authorization, options: options.data?.options })}
      />
    ),
    leaving: <Leaving clientName={clientName} redirectTo={approve.data?.redirectTo ?? ''} />,
  } as const;
  return (
    <CenteredScreen>
      <div className="w-full max-w-[480px] flex flex-col gap-6">
        <h1 className="m-0 text-display text-ink">{t('consent.title')}</h1>
        {views[view]}
      </div>
    </CenteredScreen>
  );
}
