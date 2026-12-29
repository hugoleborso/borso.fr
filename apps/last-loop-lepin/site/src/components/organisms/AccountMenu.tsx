import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { initialsAvatar } from '../../lib/initials.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { navigate } from '../../lib/navigation';
import { useSignOut } from '../../lib/queries/auth';
import { ErrorText } from '../atoms/ErrorText';
import { InitialsAvatar } from '../atoms/InitialsAvatar';
import { Show } from '../atoms/Show';

const ADMIN_PATH = '/admin';
const ACCOUNT_AVATAR_CLASS =
  'shrink-0 flex items-center justify-center w-[60px] h-[60px] rounded-full border-2 border-ink font-display font-black type-28 uppercase text-bg';
const ACCOUNT_ROW_CLASS =
  'flex w-full min-h-12 items-center justify-between border-b border-ink font-mono text-[13px] uppercase text-ink no-underline';
const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'type-20',
  long: 'text-[14px] lg:type-20',
};

export interface AccountSummary {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly isOrganiser: boolean;
}

interface AccountMenuProps {
  readonly account: AccountSummary;
}

// @FollowsBlueprint organism-mutation-panel
export function AccountMenu({ account }: AccountMenuProps) {
  const { t } = useTranslation();
  const signOut = useSignOut();
  const avatar = initialsAvatar(account.displayName);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-3.5">
        <InitialsAvatar
          initials={avatar.initials}
          backgroundColor="var(--color-forest)"
          className={ACCOUNT_AVATAR_CLASS}
        />
        <div className="min-w-0">
          <div
            className={clsx(
              'break-words leading-tight font-bold',
              NAME_CLASS_BY_SIZE[selectNameSize(account.displayName)],
            )}
          >
            {account.displayName}
          </div>
          <div className="break-words font-mono text-[12px] text-ink-3">{account.email}</div>
        </div>
      </div>
      <Show when={account.isOrganiser}>
        <a
          href={ADMIN_PATH}
          className={ACCOUNT_ROW_CLASS}
          onClick={(event) => {
            event.preventDefault();
            navigate(ADMIN_PATH);
          }}
        >
          <span>{t('account.organiser-space')}</span>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </a>
      </Show>
      <button
        type="button"
        className="flex min-h-11 items-center gap-2 self-start font-mono text-[13px] uppercase text-ink disabled:opacity-50"
        disabled={signOut.isPending}
        onClick={() => {
          signOut.mutate();
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
        </svg>
        {t(signOut.isPending ? 'account.signing-out' : 'account.sign-out')}
      </button>
      <Show when={signOut.isError}>
        <ErrorText>{t('registration.error.generic')}</ErrorText>
      </Show>
    </section>
  );
}
