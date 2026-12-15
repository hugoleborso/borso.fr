import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import type { UnclaimedRequestDto } from '../../lib/unclaimed-request.utils';
import {
  isClaimable,
  selectClaimTimeLeftMs,
  selectShownClaimStatus,
} from '../../lib/unclaimed-request.utils';
import { ReceiptRow } from '../atoms/ReceiptRow';
import { Show } from '../atoms/Show';
import { selectUnclaimedStatusLabelKey } from './registration-status.core';
import type { ClaimFooter } from './shotgun-card.core';
import { formatMinutesAndSeconds, selectKindLabelKey } from './shotgun-card.core';
import { SignInPanel } from './SignInPanel';

interface UnclaimedRequestPanelProps {
  readonly unclaimedRequests: readonly UnclaimedRequestDto[];
  readonly nowMs: number;
  readonly footer: ClaimFooter;
  readonly isClaiming: boolean;
  readonly onClaim: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function UnclaimedRequestPanel({
  unclaimedRequests,
  nowMs,
  footer,
  isClaiming,
  onClaim,
}: UnclaimedRequestPanelProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-4" data-testid="unclaimed-request">
      {unclaimedRequests.map((unclaimedRequest) => (
        <dl
          key={unclaimedRequest.requestId}
          className="m-0 flex flex-col border-2 border-ink bg-card px-4"
        >
          <ReceiptRow
            label={t('shotgun.claim.kind')}
            value={t(selectKindLabelKey(unclaimedRequest.kind))}
          />
          <ReceiptRow
            label={t('shotgun.claim.status')}
            value={t(
              selectUnclaimedStatusLabelKey(selectShownClaimStatus(unclaimedRequest, nowMs)),
            )}
          />
          {listPresent(unclaimedRequest.rank).map((rank) => (
            <ReceiptRow key="rank" label={t('shotgun.claim.rank')} value={String(rank)} />
          ))}
          {listPresent(unclaimedRequest.waitlistPosition).map((position) => (
            <ReceiptRow
              key="waitlist-position"
              label={t('shotgun.claim.waitlist-position')}
              value={String(position)}
            />
          ))}
          <Show when={isClaimable(unclaimedRequest, nowMs)}>
            <ReceiptRow
              label={t('shotgun.claim.time-left')}
              value={formatMinutesAndSeconds(selectClaimTimeLeftMs(unclaimedRequest, nowMs))}
            />
          </Show>
        </dl>
      ))}
      <Show when={footer === 'sign-in'}>
        <SignInPanel place="account" onSignedIn={onClaim} />
      </Show>
      <Show when={footer === 'claim'}>
        <button
          type="button"
          disabled={isClaiming}
          onClick={onClaim}
          className="flex min-h-14 items-center justify-center border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50"
        >
          {t(selectLabel(isClaiming, 'shotgun.claim.submitting', 'shotgun.claim.submit'))}
        </button>
      </Show>
    </section>
  );
}
