import { PLAYER_COLOURS, type PlayerColour } from '@domain/game-settings.types';
import { Fingerprint, LogOut, UserRound } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountButton } from '@site/components/atoms/account/AccountButton';
import { AccountField } from '@site/components/atoms/account/AccountField';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { ColourSwatch } from '@site/components/atoms/account/ColourSwatch';
import {
  type EmailDelivery,
  type PlayerView,
  useAddPasskey,
  useProfileChange,
  useSignOut,
  useVerificationResend,
} from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { isPasskeySupported } from '@site/lib/account/passkey.adapter';
import {
  COLOUR_LABEL_KEY,
  METHOD_LABEL_KEY,
  readTextField,
  selectProfileChoices,
} from './account-view.core';

interface ProfilePanelProps {
  readonly player: PlayerView;
  readonly signUpDelivery: EmailDelivery | null;
}

const SIGN_UP_NOTICE_KEY = {
  sent: 'signUp.sent',
  none: 'signUp.sent',
  refused: 'signUp.notSent',
} as const;

const RESEND_NOTICE_KEY = {
  sent: 'profile.resent',
  none: 'profile.resent',
  refused: 'profile.resendRefused',
} as const;

function readChosenColour(form: FormData): PlayerColour | undefined {
  const chosen = readTextField(form, 'colour');
  return PLAYER_COLOURS.find((colour) => colour === chosen);
}

// @FollowsBlueprint organism-mutation-panel
export function ProfilePanel({ player, signUpDelivery }: ProfilePanelProps) {
  const { t } = useTranslation('account');
  const profileChange = useProfileChange();
  const addPasskey = useAddPasskey();
  const resend = useVerificationResend();
  const signOut = useSignOut();
  const choices = selectProfileChoices(player, isPasskeySupported());
  const failure = profileChange.error ?? addPasskey.error ?? resend.error ?? signOut.error;

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    profileChange.mutate({
      nickname: readTextField(form, 'nickname'),
      colour: readChosenColour(form),
    });
  }

  return (
    <div className="flex flex-col gap-5 text-left">
      {signUpDelivery === null ? null : (
        <AccountNotice tone="success">{t(SIGN_UP_NOTICE_KEY[signUpDelivery])}</AccountNotice>
      )}
      <form className="flex flex-col gap-3" onSubmit={save}>
        <AccountField
          label={t('profile.nickname')}
          name="nickname"
          icon={UserRound}
          autoComplete="nickname"
          defaultValue={player.nickname}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-muted mb-1 text-sm">{t('profile.colour')}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {PLAYER_COLOURS.map((colour) => (
              <label
                key={colour}
                className="rounded-card has-checked:border-ink flex min-h-11 flex-col items-center gap-1 border-2 border-transparent p-1 text-xs"
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="colour"
                  value={colour}
                  defaultChecked={player.colour === colour}
                />
                <ColourSwatch colour={colour} size="small" />
                {t(COLOUR_LABEL_KEY[colour])}
              </label>
            ))}
          </div>
        </fieldset>
        {profileChange.isSuccess ? (
          <AccountNotice tone="success">{t('profile.saved')}</AccountNotice>
        ) : null}
        <AccountButton tone="primary" type="submit" isBusy={profileChange.isPending}>
          {t('profile.save')}
        </AccountButton>
      </form>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg">{t('profile.methods')}</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {player.signInMethods.map((method) => (
            <li key={method}>{t(METHOD_LABEL_KEY[method])}</li>
          ))}
        </ul>
        {player.email === null ? null : (
          <p className="text-muted text-sm break-all">
            {player.email} ·{' '}
            {player.isEmailVerified ? t('profile.emailVerified') : t('profile.emailUnverified')}
          </p>
        )}
        {choices.needsEmailConfirmation ? (
          <AccountButton
            tone="quiet"
            isBusy={resend.isPending}
            onClick={() => {
              resend.mutate();
            }}
          >
            {t('profile.resend')}
          </AccountButton>
        ) : null}
        {resend.data === undefined ? null : (
          <AccountNotice tone="success">{t(RESEND_NOTICE_KEY[resend.data])}</AccountNotice>
        )}
        {choices.canAddPasskey ? (
          <AccountButton
            tone="secondary"
            isBusy={addPasskey.isPending}
            onClick={() => {
              addPasskey.mutate();
            }}
          >
            <Fingerprint aria-hidden="true" className="size-5" />
            {t('profile.addPasskey')}
          </AccountButton>
        ) : null}
        {addPasskey.isSuccess ? (
          <AccountNotice tone="success">{t('profile.passkeyAdded')}</AccountNotice>
        ) : null}
      </section>

      {failure === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(failure))}</AccountNotice>
      )}
      <AccountButton
        tone="secondary"
        isBusy={signOut.isPending}
        onClick={() => {
          signOut.mutate();
        }}
      >
        <LogOut aria-hidden="true" className="size-5" />
        {t('profile.signOut')}
      </AccountButton>
    </div>
  );
}
