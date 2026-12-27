import { ColourSwatch } from '@site/components/atoms/account/ColourSwatch';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PageShell } from '@site/components/atoms/PageShell';
import { PointsCoin } from '@site/components/atoms/PointsCoin';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { TextField } from '@site/components/atoms/TextField';
import { HomeTile } from '@site/components/molecules/HomeTile';
import { useMe } from '@site/lib/account/account.queries';
import { loadProfile, loadSeatToken } from '@site/lib/device-profile.store';
import { isCompleteJoinCode, normalizeJoinCode } from '@domain/join-code.core';
import { composeSoloBody, DEFAULT_BOT_LEVEL } from '@site/lib/game-draft.core';
import { resetDraft } from '@site/lib/game-draft.store';
import { selectResumableGame } from '@site/lib/home-screen.core';
import { navigateTo } from '@site/lib/navigation.store';
import { useCreateGame, useGame } from '@site/lib/queries/game.queries';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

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
      <header className="flex h-16 shrink-0 items-center gap-3">
        <GameIcon concept="marker.island-bonus" size={40} className="text-gold" />
        <h1 className="font-display flex-1 text-[1.875rem] leading-12 font-semibold">
          {t('title')}
        </h1>
        <button
          type="button"
          aria-label={t('account')}
          onClick={() => navigateTo({ name: 'account', search: '' })}
          className="brass-button face-paper flex size-12 shrink-0 items-center justify-center rounded-full"
        >
          <ColourSwatch colour={ownColour} size="profile">
            <GameIcon concept="ui.account" size={28} />
          </ColourSwatch>
        </button>
      </header>
      {resumable === null ? null : (
        <TableCard isHighlighted>
          <div className="flex items-center gap-2">
            <GameIcon
              concept={resumable.mode === 'rush' ? 'ui.mode-rush' : 'ui.mode-classic'}
              size={22}
              className="text-gold-deep"
            />
            <span className="text-row flex-1">
              {t(resumable.status === 'lobby' ? 'lobbyOpen' : 'gameLive')}
            </span>
            {resumable.isOwnTurn ? (
              <span className="text-ink-soft text-label flex items-center gap-1">
                <GameIcon concept="ui.waiting" size={16} />
                {t('yourTurn')}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            {resumable.colours.map((colour) => {
              const paint = paintPlayerColour(colour);
              return <ColourDisc key={colour} fill={paint.body} ink={paint.ink} size={28} />;
            })}
            <span className="flex-1" />
            <PointsCoin points={resumable.points} size="score" />
            <span className="text-ink-soft text-sm">{`/ ${resumable.pointTarget}`}</span>
          </div>
          <TableButton
            tone="primary"
            size="action"
            onPress={() => navigateTo({ name: 'game', code: resumable.code })}
          >
            <GameIcon concept="ui.resume" size={22} />
            {t('resume')}
          </TableButton>
        </TableCard>
      )}
      <div className="flex gap-2">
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
        <GameIcon concept="marker.bot" size={30} />
        <span className="flex-1 text-center text-base">{t('solo')}</span>
        <span className="flex -space-x-2">
          {SOLO_PREVIEW_COLOURS.map((colour) => {
            const paint = paintPlayerColour(colour);
            return (
              <ColourDisc key={colour} fill={paint.body} ink={paint.ink} size={26} isDashed>
                <GameIcon concept={`bot-level.${DEFAULT_BOT_LEVEL}`} size={14} />
              </ColourDisc>
            );
          })}
        </span>
        <GameIcon concept="ui.more" size={20} />
      </TableButton>
      {createGame.isError ? (
        <p role="alert" className="text-no text-sm">
          {t('failed')}
        </p>
      ) : null}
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
