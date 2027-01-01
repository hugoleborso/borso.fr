import { PLAYER_COLOURS, type PlayerColour } from '@domain/game-settings.types';
import { Fingerprint, LogOut, UserRound } from 'lucide-react';
import { type SubmitEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TableButton } from '@site/components/atoms/TableButton';
import { AccountField } from '@site/components/atoms/account/AccountField';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { ColourBead } from '@site/components/atoms/ColourBead';
import {
  type PlayerView,
  useAddPasskey,
  useProfileChange,
  useSignOut,
} from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { isPasskeySupported } from '@site/lib/account/passkey.adapter';
import {
  type AccountArrival,
  COLOUR_LABEL_KEY,
  METHOD_LABEL_KEY,
  readTextField,
  selectProfileChoices,
} from './account-view.core';

interface ProfilePanelProps {
  readonly player: PlayerView;
  readonly arrival: AccountArrival | null;
  readonly onSignedOut: () => void;
}

type RefusalKey = ReturnType<typeof selectRefusalKey>;

const ARRIVAL_NOTICE_KEY = {
  'signed-in': 'signIn.done',
  'signed-up': 'signUp.done',
} as const satisfies Record<AccountArrival, string>;

type ProfileNotice =
  | { readonly tone: 'refusal'; readonly key: RefusalKey }
  | {
      readonly tone: 'success';
      readonly key:
        | (typeof ARRIVAL_NOTICE_KEY)[AccountArrival]
        | 'profile.saved'
        | 'profile.passkeyAdded';
    };

function readChosenColour(form: FormData): PlayerColour | undefined {
  const chosen = readTextField(form, 'colour');
  return PLAYER_COLOURS.find((colour) => colour === chosen);
}

// @FollowsBlueprint organism-mutation-panel
export function ProfilePanel({ player, arrival, onSignedOut }: ProfilePanelProps) {
  const { t } = useTranslation('account');
  const profileChange = useProfileChange();
  const addPasskey = useAddPasskey();
  const signOut = useSignOut();
  const choices = selectProfileChoices(player, isPasskeySupported());
  const [latest, setLatest] = useState<ProfileNotice | null | undefined>();
  const welcome: ProfileNotice | null =
    arrival === null ? null : { tone: 'success', key: ARRIVAL_NOTICE_KEY[arrival] };
  const notice = latest === undefined ? welcome : latest;

  function refuse(error: Error) {
    setLatest({ tone: 'refusal', key: selectRefusalKey(error) });
  }

  function addAccessKey() {
    setLatest(null);
    addPasskey.mutate(undefined, {
      onSuccess: () => setLatest({ tone: 'success', key: 'profile.passkeyAdded' }),
      onError: refuse,
    });
  }

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setLatest(null);
    const form = new FormData(event.currentTarget);
    profileChange.mutate(
      { nickname: readTextField(form, 'nickname'), colour: readChosenColour(form) },
      {
        onSuccess: () => setLatest({ tone: 'success', key: 'profile.saved' }),
        onError: refuse,
      },
    );
  }

  return (
    <div className="flex flex-col gap-2 short:gap-1 text-left">
      <form className="flex flex-col gap-[5px] short:gap-[3px]" onSubmit={save}>
        <AccountField
          label={t('profile.nickname')}
          name="nickname"
          icon={UserRound}
          autoComplete="nickname"
          defaultValue={player.nickname}
        />
        <fieldset>
          <legend className="text-ink-soft text-sm">{t('profile.colour')}</legend>
          <div className="grid grid-cols-6 gap-1">
            {PLAYER_COLOURS.map((colour) => (
              <label
                key={colour}
                className="has-focus-visible:outline-sea-deep relative flex h-12.5 with-offer:short:h-11 items-center justify-center rounded-full has-focus-visible:outline-3"
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="colour"
                  value={colour}
                  defaultChecked={player.colour === colour}
                />
                <ColourBead colour={colour} />
                <span className="sr-only">{t(COLOUR_LABEL_KEY[colour])}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <TableButton tone="primary" size="action" type="submit" isBusy={profileChange.isPending}>
          {t('profile.save')}
        </TableButton>
      </form>

      <section className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{t('profile.methods')}</h2>
        <ul className="flex flex-wrap gap-x-3 text-sm">
          {player.signInMethods.map((method) => (
            <li key={method}>{t(METHOD_LABEL_KEY[method])}</li>
          ))}
        </ul>
        {player.email === null ? null : (
          <p className="text-ink-soft line-clamp-2 text-sm wrap-anywhere">{player.email}</p>
        )}
        {notice === null ? null : <AccountNotice tone={notice.tone}>{t(notice.key)}</AccountNotice>}
        {choices.canAddPasskey ? (
          <TableButton tone="paper" size="bar" isBusy={addPasskey.isPending} onPress={addAccessKey}>
            <Fingerprint aria-hidden="true" className="size-5" />
            {t('profile.addPasskey')}
          </TableButton>
        ) : null}
      </section>

      <TableButton
        tone="paper"
        size="bar"
        isBusy={signOut.isPending}
        onPress={() => {
          setLatest(null);
          signOut.mutate(undefined, { onSuccess: onSignedOut, onError: refuse });
        }}
      >
        <LogOut aria-hidden="true" className="size-5" />
        {t('profile.signOut')}
      </TableButton>
    </div>
  );
}
