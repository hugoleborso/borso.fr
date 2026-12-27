import { ColourSwatch } from '@site/components/atoms/account/ColourSwatch';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { LogoIsland } from '@site/components/atoms/LogoIsland';
import { PageShell } from '@site/components/atoms/PageShell';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { TextField } from '@site/components/atoms/TextField';
import { HomeTile } from '@site/components/molecules/HomeTile';
import { useMe } from '@site/lib/account/account.queries';
import { loadProfile, loadSeatToken } from '@site/lib/device-profile.store';
import { isCompleteJoinCode, normalizeJoinCode } from '@domain/join-code.core';
import { composeSoloBody } from '@site/lib/game-draft.core';
import { resetDraft } from '@site/lib/game-draft.store';
import { selectResumableGame } from '@site/lib/home-screen.core';
import { navigateTo } from '@site/lib/navigation.store';
import { LOGO_BOUNDS, LOGO_LAND, LOGO_WIDER_SAND } from '@site/lib/sea/logo-land.utils';
import { useCreateGame, useGame } from '@site/lib/queries/game.queries';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSeaShore } from './sea-shore.hook';

const SOLO_PREVIEW_COLOURS = ['blue', 'orange', 'white'] as const;

// @FollowsBlueprint organism-query-owning
export function HomeScreen() {
  const { t } = useTranslation('home');
  const [profile] = useState(loadProfile);
  const lastCode = profile.lastGameCode ?? '';
  const lastToken = lastCode === '' ? null : loadSeatToken(lastCode);
  const lastGame = useGame(lastToken === null ? '' : lastCode, lastToken);
  const resumable = selectResumableGame(lastGame.data);
  const [typedCode, setTypedCode] = useState<string | null>(null);
  const createGame = useCreateGame();
  const signedInPlayer = useMe();
  // eslint-disable-next-line borso/no-default-on-unread-data -- the swatch without a colour is the one drawn for nobody known
  const ownColour = signedInPlayer.data?.colour ?? 'none';
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  useSeaShore({
    land: LOGO_LAND,
    widerSand: LOGO_WIDER_SAND,
    whole: LOGO_BOUNDS,
    visible: LOGO_BOUNDS,
    frame: logo,
  });

  const playSolo = () => {
    // eslint-disable-next-line borso/no-default-on-unread-data -- the name kept on this phone stands in, and it was typed by the same person
    const known = signedInPlayer.data?.nickname ?? profile.nickname;
    const nickname = known === '' ? t('defaultNickname') : known;
    createGame.mutate(composeSoloBody(nickname), {
      onSuccess: (cache) => navigateTo({ name: 'game', code: cache.code }),
    });
  };
  const code = normalizeJoinCode(typedCode ?? '');
  const isCodeComplete = isCompleteJoinCode(code);
  const joinTypedCode = () => {
    if (isCodeComplete) navigateTo({ name: 'game', code });
  };

  return (
    <PageShell>
      <div className="room flex min-h-0 flex-1 flex-col">
        <button
          type="button"
          aria-label={t('account')}
          onClick={() => navigateTo({ name: 'account', search: '' })}
          className="raised-button face-quiet absolute top-2 right-3 flex size-12 items-center justify-center rounded-full"
        >
          <ColourSwatch colour={ownColour} size="profile">
            <GameIcon concept="ui.account" size={28} />
          </ColourSwatch>
        </button>
        <header className="flex min-h-41 flex-1 flex-col items-center justify-center px-2 pt-4 pb-5 wide-room:min-h-20 wide-room:flex-row wide-room:justify-start wide-room:gap-3 wide-room:py-2">
          <LogoIsland ref={setLogo} />
          <h1 className="font-display title-sand text-logo shrink-0">{t('title')}</h1>
        </header>
        <div className="flex shrink-0 flex-col gap-3 px-2 pb-3">
          {resumable === null ? null : (
            <TableButton
              tone="primary"
              size="action"
              onPress={() => navigateTo({ name: 'game', code: resumable.code })}
            >
              <span className="leading-6 text-balance">{t(resumable.labelKey)}</span>
            </TableButton>
          )}
          <div className="grid grid-cols-2 gap-3">
            <HomeTile
              concept="ui.create"
              label={t('create')}
              onPress={() => {
                resetDraft();
                navigateTo({ name: 'create-rules' });
              }}
            />
            <HomeTile concept="ui.join" label={t('join')} onPress={() => setTypedCode('')} />
          </div>
          <TableButton tone="paper" size="row" onPress={playSolo} isBusy={createGame.isPending}>
            <span className="text-action flex-1 text-left leading-6 text-balance">{t('solo')}</span>
            <span className="flex gap-3">
              {SOLO_PREVIEW_COLOURS.map((colour) => (
                <RobotFace key={colour} colour={colour} size={32} />
              ))}
            </span>
          </TableButton>
        </div>
        {createGame.isError ? (
          <p role="alert" className="text-no text-sm">
            {t('failed')}
          </p>
        ) : null}
      </div>
      {typedCode === null ? null : (
        <SheetPanel dim="light" label={t('join')} onDismiss={() => setTypedCode(null)}>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              joinTypedCode();
            }}
          >
            <h2 className="font-display text-title">{t('joinTitle')}</h2>
            <TextField
              value={code}
              label={t('code')}
              placeholder={t('codePlaceholder')}
              onChange={setTypedCode}
              maxLength={8}
              isCode
            />
            <TableButton type="submit" tone="primary" size="action" isDisabled={!isCodeComplete}>
              <GameIcon concept="ui.join" size={22} />
              {t('join')}
            </TableButton>
          </form>
        </SheetPanel>
      )}
    </PageShell>
  );
}
