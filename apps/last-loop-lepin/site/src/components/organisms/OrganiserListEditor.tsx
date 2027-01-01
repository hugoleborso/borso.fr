import { MAXIMUM_EMAIL_LENGTH } from '@domain/account-limits.core';
import { MAXIMUM_ORGANISERS } from '@domain/registration-limits.core';
import clsx from 'clsx';
import { selectLabel } from '../../lib/label.utils';
import { useState } from 'react';
import { Icon } from '../atoms/Icon';
import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { FormField } from '../molecules/FormField';
import {
  addOrganiserEmail,
  isOrganiserListFull,
  removeOrganiserEmail,
} from './registration-settings-form.core';

const EMAIL_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'text-[13px]',
  long: 'text-[11px] leading-tight',
};

interface OrganiserListEditorProps {
  readonly emails: readonly string[];
  readonly signedInEmail: string;
  readonly onEmailsChange: (emails: readonly string[]) => void;
}

// @FollowsBlueprint organism-presentational
export function OrganiserListEditor({
  emails,
  signedInEmail,
  onEmailsChange,
}: OrganiserListEditorProps) {
  const { t } = useTranslation();
  const isListFull = isOrganiserListFull(emails);
  const [draft, setDraft] = useState('');
  const [isDraftRefused, setIsDraftRefused] = useState(false);

  return (
    <div
      role="group"
      aria-label={t('admin.config.organisers')}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 short:gap-1"
    >
      <ul
        // eslint-disable-next-line borso/no-vertical-scroll-container -- The organisers are the one list of this tab.
        className="m-0 min-h-0 list-none overflow-y-auto border-2 border-ink p-0"
      >
        <Show when={emails.length === 0}>
          <li className="px-3 py-3 font-mono text-[12px] text-ink-3">
            {t('admin.config.no-organiser')}
          </li>
        </Show>
        {emails.map((email) => (
          <li
            key={email}
            className="flex min-h-12 items-center gap-3 border-b border-line px-3 py-1 last:border-b-0"
          >
            <span
              className={clsx(
                'min-w-0 flex-1 break-all font-mono',
                EMAIL_CLASS_BY_SIZE[selectNameSize(email)],
              )}
            >
              {email}
            </span>
            <Show when={email !== signedInEmail}>
              <button
                type="button"
                className="flex min-h-11 min-w-11 items-center justify-center text-danger"
                aria-label={t('admin.config.remove-organiser', { email })}
                onClick={() => {
                  onEmailsChange(removeOrganiserEmail(emails, email));
                }}
              >
                <Icon name="close" size={18} />
              </button>
            </Show>
          </li>
        ))}
      </ul>
      <FormField
        maximumLength={MAXIMUM_EMAIL_LENGTH}
        id="organiser-email"
        label={t('admin.config.organiser-email')}
        type="email"
        value={draft}
        onValueChange={setDraft}
      />
      <Show when={isDraftRefused}>
        <ErrorText>{t('admin.config.organiser-invalid')}</ErrorText>
      </Show>
      <button
        type="button"
        disabled={isListFull}
        className="flex min-h-11 shrink-0 items-center justify-center gap-2 border-2 border-ink bg-bg-elev font-mono text-[12px] font-semibold uppercase disabled:opacity-50"
        onClick={() => {
          const next = addOrganiserEmail(emails, draft);
          setIsDraftRefused(next === null);
          for (const added of listPresent(next)) {
            onEmailsChange(added);
            setDraft('');
          }
        }}
      >
        {t(selectLabel(isListFull, 'admin.config.organisers-full', 'admin.config.add-organiser'), {
          maximum: MAXIMUM_ORGANISERS,
        })}
      </button>
    </div>
  );
}
