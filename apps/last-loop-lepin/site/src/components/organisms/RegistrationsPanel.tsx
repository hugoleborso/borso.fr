import clsx from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatRaceDate, formatTimeOfDay } from '../../lib/formatters.utils';
import { selectLabel } from '../../lib/label.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent, listWhen } from '../../lib/optional.utils';
import {
  type AdminRegistrationAction,
  useAdminRegistrationAction,
  useAdminRegistrations,
  useRequestsBeingActedOn,
} from '../../lib/queries/registration.queries';
import type { AdminRegistrationRowDto, RaceEditionDto } from '../../lib/race.types';
import { Button } from '../atoms/Button';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { Show } from '../atoms/Show';
import { BottomSheet } from '../molecules/BottomSheet';
import { WhenRead } from '../molecules/WhenRead';
import { type AdminErrorMessage, type SheetRefusal, selectSheetFailure } from './admin-errors.core';
import { joinNamedFailure, nameFailure, selectShownNames } from './send-refusal.core';
import { selectSeatStatusLabelKey } from './registration-status.core';
import {
  countRegistrations,
  formatRankLabel,
  isActionDestructive,
  listRowActions,
  selectActionConfirmKey,
  selectActionLabelKey,
  selectActionVariant,
  selectRowDisplayName,
} from './registrations-panel.core';
import { RefusalText } from './RefusalText';
import { PasswordResetCard } from './PasswordResetCard';
import { PasswordResetForm } from './PasswordResetForm';
import { type ReportFailure, sendAbout } from './send-about.utils';
import { selectKindLabelKey } from './shotgun-card.core';

const EMPTY_ROWS: readonly AdminRegistrationRowDto[] = [];

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: '',
  long: 'font-display text-[11px] leading-tight',
};

const EMAIL_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: '',
  long: 'font-display text-[11px] leading-none',
};

interface RegistrationsPanelProps {
  readonly edition: RaceEditionDto;
  readonly locale: string;
  readonly failure: AdminErrorMessage | null;
  readonly onFailureChange: ReportFailure;
}

// @FollowsBlueprint organism-mutation-panel
export function RegistrationsPanel({
  edition,
  locale,
  onFailureChange,
  failure,
}: RegistrationsPanelProps) {
  const { t } = useTranslation();
  const registrations = useAdminRegistrations(edition.slug);
  const markPaid = useAdminRegistrationAction(edition.slug, 'paid');
  const markRefunded = useAdminRegistrationAction(edition.slug, 'refunded');
  const markWithdrawn = useAdminRegistrationAction(edition.slug, 'withdrawn');
  const [view, setView] = useState<'list' | 'password'>('list');
  const [resettingRequestId, setResettingRequestId] = useState<string | null>(null);
  const [sheetRefusal, setSheetRefusal] = useState<SheetRefusal | null>(null);
  const requestsBeingActedOn = useRequestsBeingActedOn();
  const mutationByAction = { paid: markPaid, refunded: markRefunded, withdrawn: markWithdrawn };
  const rows = registrations.data?.registrations ?? EMPTY_ROWS;
  const counts = countRegistrations(rows);
  const isRefusalLong = selectNameSize(selectShownNames(failure?.about ?? [])) === 'long';

  function runAction(action: AdminRegistrationAction, row: AdminRegistrationRowDto): void {
    const name = selectRowDisplayName(row, t('admin.registrations.unclaimed'));
    const isConfirmed =
      !isActionDestructive(action) ||
      globalThis.confirm(
        t(selectActionConfirmKey(row), {
          action: t(selectActionLabelKey(action)),
          name,
        }),
      );
    for (const requestId of listWhen(isConfirmed, row.requestId)) {
      sendAbout(onFailureChange, {
        send: mutationByAction[action],
        variables: { requestId },
        about: name,
      });
    }
  }

  return (
    <>
      <SegmentedChoice
        label={t('admin.tab.registrations')}
        options={[
          { value: 'list', label: t('admin.tab.registrations') },
          { value: 'password', label: t('admin.registrations.segment-password') },
        ]}
        selected={view}
        onSelect={setView}
      />
      <Show when={view === 'password'}>
        <PasswordResetCard place="tab" onFailureChange={onFailureChange} />
      </Show>
      <Show when={view === 'list'}>
        <Show when={!isRefusalLong}>
          <WhenRead isRead={registrations.data !== undefined}>
            <p className="m-0 shrink-0 font-mono text-[11px] short:leading-tight uppercase tabular-nums text-ink-3">
              {t('admin.registrations.counts', { ...counts })}
            </p>
          </WhenRead>
        </Show>
        <Show when={registrations.data !== undefined && rows.length === 0}>
          <p className="m-0 text-ink-3">{t('admin.registrations.empty')}</p>
        </Show>
        <Show when={rows.length > 0}>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- The entries are the one list of this screen.
            className="m-0 min-h-0 list-none overflow-y-auto border-2 border-ink bg-bg-elev p-0"
          >
            {rows.map((row) => (
              <li
                key={row.requestId}
                className="flex flex-col gap-2 border-b border-line-soft px-4 py-3 short:gap-0.5 short:px-3 short:py-0.5 last:border-b-0"
              >
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 short:gap-y-0 short:leading-tight">
                  <span className="font-mono text-[13px] font-semibold tabular-nums">
                    {formatRankLabel(row.rank)}
                  </span>
                  <strong
                    className={clsx(
                      'min-w-0 flex-[1_1_136px] break-words',
                      NAME_CLASS_BY_SIZE[
                        selectNameSize(
                          selectRowDisplayName(row, t('admin.registrations.unclaimed')),
                        )
                      ],
                    )}
                  >
                    {selectRowDisplayName(row, t('admin.registrations.unclaimed'))}
                  </strong>
                  <span className="shrink-0 font-mono text-[11px] uppercase text-ink-3">
                    {t(selectKindLabelKey(row.kind))}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-semibold uppercase">
                    {t(selectSeatStatusLabelKey(row.status))}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 short:gap-x-3 short:gap-y-0 font-mono text-[12px] short:leading-tight text-ink-2">
                  <span>{row.paymentReference}</span>
                  <span
                    className={clsx(
                      'min-w-0 break-all',
                      EMAIL_CLASS_BY_SIZE[selectNameSize(row.email)],
                    )}
                  >
                    {row.email}
                  </span>
                  {listPresent(row.teamName).map((teamName) => (
                    <span
                      key="team"
                      className={clsx(
                        'min-w-0 break-words',
                        NAME_CLASS_BY_SIZE[selectNameSize(teamName)],
                      )}
                    >
                      {teamName}
                    </span>
                  ))}
                  {listPresent(row.teamCompleteness).map((completeness) => (
                    <span key="completeness">
                      {t('admin.registrations.team-signed', {
                        signed: completeness.signedCount,
                        size: completeness.size,
                      })}
                    </span>
                  ))}
                  <Show when={row.teamCompleteness === null}>
                    <span>
                      {t(
                        selectLabel(
                          row.hasSignedWaiver,
                          'admin.registrations.waiver-signed',
                          'admin.registrations.waiver-missing',
                        ),
                      )}
                    </span>
                  </Show>
                  {listPresent(row.transferDeclaredAt).map((declaredAt) => (
                    <span key="declared" className="text-forest">
                      {t('admin.registrations.transfer-declared', {
                        date: formatRaceDate(new Date(declaredAt), locale),
                        time: formatTimeOfDay(new Date(declaredAt), locale),
                      })}
                    </span>
                  ))}
                  {listPresent(row.deadline).map((deadline) => (
                    <span key="deadline">
                      {t('admin.registrations.deadline', {
                        date: formatRaceDate(new Date(deadline), locale),
                        time: formatTimeOfDay(new Date(deadline), locale),
                      })}
                    </span>
                  ))}
                  {listPresent(row.bibLabel).map((bibLabel) => (
                    <span key="bib">{t('admin.registrations.bib', { bib: bibLabel })}</span>
                  ))}
                </div>
                <div className="flex flex-col gap-2 empty:hidden short:flex-row short:flex-wrap short:gap-1 short:**:[button]:px-2">
                  <Show when={row.usesPassword}>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="small"
                        onClick={() => {
                          onFailureChange(null);
                          setSheetRefusal(null);
                          setResettingRequestId(row.requestId);
                        }}
                      >
                        {t('admin.password-reset.row-action')}
                      </Button>
                    </div>
                  </Show>
                  <Show when={listRowActions(row).length > 0}>
                    <div className="flex flex-wrap gap-2 short:gap-1">
                      {listRowActions(row).map((action) => (
                        <Button
                          key={action}
                          size="small"
                          variant={selectActionVariant(action)}
                          disabled={requestsBeingActedOn.has(row.requestId)}
                          onClick={() => {
                            runAction(action, row);
                          }}
                        >
                          {t(selectActionLabelKey(action))}
                        </Button>
                      ))}
                    </div>
                  </Show>
                </div>
              </li>
            ))}
          </ul>
        </Show>
        {rows
          .filter((row) => row.requestId === resettingRequestId)
          .map((row) => (
            <BottomSheet
              key={row.requestId}
              title={t('admin.password-reset.row-action')}
              closeLabel={t('common.action.close')}
              onClose={() => {
                setResettingRequestId(null);
              }}
            >
              <p className="m-0 break-words font-semibold">
                {selectRowDisplayName(row, t('admin.registrations.unclaimed'))}
              </p>
              <PasswordResetForm
                idPrefix={`password-reset-${row.requestId}`}
                email={row.email}
                asksEmail={false}
                onFailureChange={(failed) => {
                  const refusal = nameFailure(
                    failed,
                    selectRowDisplayName(row, t('admin.registrations.unclaimed')),
                  );
                  setSheetRefusal({ requestId: row.requestId, failure: refusal });
                  onFailureChange((shown) => joinNamedFailure(shown, refusal));
                }}
              />
              <RefusalText
                failure={selectSheetFailure(sheetRefusal, row.requestId)}
                isNamedAround
              />
            </BottomSheet>
          ))}
      </Show>
    </>
  );
}
