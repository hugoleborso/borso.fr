import {
  selectColourLabelKey,
  selectModeLabelKey,
  selectShareOutcomeLabelKey,
  type ShareOutcome,
} from '@site/lib/game-labels.core';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { ActionRow } from '@site/components/atoms/ActionRow';
import { HeaderChip } from '@site/components/atoms/HeaderChip';
import { PageShell } from '@site/components/atoms/PageShell';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { ColourChoice } from '@site/components/molecules/ColourChoice';
import { ConfirmLeaveRow } from '@site/components/molecules/ConfirmLeaveRow';
import { InviteQrCode } from '@site/components/atoms/InviteQrCode';
import { LobbySeatRow } from '@site/components/molecules/LobbySeatRow';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { SeatsEditor } from '@site/components/organisms/SeatsEditor';
import type { GameCache } from '@site/lib/game-cache.core';
import {
  canRemoveLobbySeat,
  composeLobbyChange,
  draftFromLobby,
  type GameDraft,
  listHumanGuestIndexes,
} from '@site/lib/game-draft.core';
import { composeInvitationLink, formatJoinCode } from '@site/lib/invitation.core';
import {
  canStartGame,
  countSeated,
  isLeaveClosing,
  isViewerReady,
  listTakenColours,
  type LobbySeat,
  predictRobotSheetColours,
  projectLobbySeats,
  selectViewerSeat,
} from '@site/lib/lobby-screen.core';
import { goBack, replaceWith } from '@site/lib/navigation.store';
import { useSeatName } from '@site/lib/player-name.hook';
import { useChangeLobby, useLeaveLobby, useStartGame } from '@site/lib/queries/game.queries';
import { copyToClipboard, shareLink } from '@site/lib/share.adapter';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { QrCode } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface LobbyScreenProps {
  readonly cache: GameCache;
  readonly token: string | null;
}

const HOST_SEATS = 1;

const MODE_CONCEPT = { classic: 'ui.mode-classic', rush: 'ui.mode-rush' } as const;

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function LobbyScreen({ cache, token }: LobbyScreenProps) {
  const { t } = useTranslation('lobby');
  const nameSeat = useSeatName();
  const changeLobby = useChangeLobby(cache.code, token);
  const startGame = useStartGame(cache.code, token);
  const leaveLobby = useLeaveLobby(cache.code, token);
  const [botDraft, setBotDraft] = useState<GameDraft | null>(null);
  const [isColourOpen, setIsColourOpen] = useState(false);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [shared, setShared] = useState<ShareOutcome | null>(null);
  const [isConfirmingLeave, setIsConfirmingLeave] = useState(false);
  const own = selectViewerSeat(cache);
  const isHost = own === cache.hostSeat;
  const isSpectator = own === null;
  const seats = projectLobbySeats(cache);
  const { settings } = cache.view;
  const link = composeInvitationLink(window.location.origin, cache.code);
  const humanIndexes = listHumanGuestIndexes(cache.table);
  const ownColour = cache.table.find((entry) => entry.seat === own)?.colour ?? null;
  const isReady = isViewerReady(cache);
  const hasColourFailed =
    isColourOpen && changeLobby.isError && changeLobby.variables.colour !== undefined;
  const hasBotsFailed =
    botDraft !== null && changeLobby.isError && changeLobby.variables.bots !== undefined;
  const hasFailedInSheet = hasColourFailed || hasBotsFailed;
  const hasLobbyFailed = changeLobby.isError && !hasFailedInSheet;
  const failure = (
    <p role="alert" className="text-no text-sm">
      {t('failed')}
    </p>
  );

  const readSeatName = (seat: LobbySeat) => {
    if (seat.presence === 'open') return t('waiting');
    return nameSeat(seat);
  };
  const share = async () => setShared(await shareLink({ title: t('share.title'), url: link }));
  const copy = async () => setShared(await copyToClipboard(cache.code));
  const leaveNow = () =>
    leaveLobby.mutate(undefined, { onSuccess: () => replaceWith({ name: 'home' }) });
  const isClosingLeave = isLeaveClosing(cache);
  const hasAnotherHumanSatDown = isConfirmingLeave && !isClosingLeave;
  if (hasAnotherHumanSatDown) setIsConfirmingLeave(false);
  const leave = () => {
    if (isSpectator) goBack({ name: 'home' });
    else if (isClosingLeave) setIsConfirmingLeave(true);
    else leaveNow();
  };

  const ownAction = isHost ? (
    <TableButton
      tone="primary"
      size="action"
      className="min-w-0 max-sm:px-2"
      isDisabled={!canStartGame(cache)}
      isBusy={startGame.isPending}
      onPress={() => startGame.mutate()}
    >
      <GameIcon concept="ui.start" size={18} className="shrink-0" />
      {t('start')}
    </TableButton>
  ) : (
    <TableButton
      tone={isReady ? 'paper' : 'primary'}
      size="action"
      isPressed={isReady}
      isBusy={changeLobby.isPending}
      onPress={() => changeLobby.mutate({ ready: !isReady })}
    >
      <GameIcon concept={isReady ? 'ui.waiting' : 'marker.accept'} size={22} />
      {isReady ? t('waitingHost') : t('ready')}
    </TableButton>
  );

  return (
    <PageShell>
      <ScreenHeader
        title={t('title')}
        backLabel={t('back')}
        onBack={() => goBack({ name: 'home' })}
        aside={
          <HeaderChip>
            <GameIcon concept={MODE_CONCEPT[settings.mode]} size={18} />
            {t('modeAndTarget', {
              mode: t(selectModeLabelKey(settings.mode)),
              points: settings.pointTarget,
            })}
          </HeaderChip>
        }
      />
      <TableCard isHighlighted>
        <p className="font-display text-code text-center tracking-wider" aria-label={t('code')}>
          {formatJoinCode(cache.code)}
        </p>
        {isHost ? (
          <div className="flex gap-2">
            <TableButton tone="primary" size="bar" onPress={() => void share()}>
              <GameIcon concept="ui.share" size={20} />
              {t('share.button')}
            </TableButton>
            <TableButton
              tone="paper"
              size="block"
              label={t('qr.open')}
              onPress={() => setIsQrOpen(true)}
            >
              <QrCode aria-hidden="true" className="size-5.5" />
            </TableButton>
          </div>
        ) : (
          <TableButton tone="paper" size="bar" onPress={() => void copy()}>
            <GameIcon concept="ui.copy" size={20} />
            {t('copy')}
          </TableButton>
        )}
        {shared === null ? null : (
          <p className="text-ink-soft text-center text-sm" role="status">
            {t(selectShareOutcomeLabelKey(shared))}
          </p>
        )}
      </TableCard>
      <h2 className="text-ink-soft text-label">
        {t('players', { seated: countSeated(cache), total: settings.seatCount })}
      </h2>
      <ul
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the lobby, its seats
        className="flex min-h-0 flex-1 flex-col gap-[5px] overflow-y-auto"
      >
        {seats.map((seat) => (
          <LobbySeatRow
            key={seat.seat}
            name={readSeatName(seat)}
            colour={seat.colour}
            botLevel={seat.botLevel}
            isHost={seat.isHost}
            isOwn={seat.isOwn}
            presence={seat.presence}
            isReady={seat.isReady}
          />
        ))}
      </ul>
      {startGame.isError || hasLobbyFailed || leaveLobby.isError ? failure : null}
      {isConfirmingLeave ? (
        <ConfirmLeaveRow
          question={t('leaveConfirm.question')}
          stayLabel={t('leaveConfirm.stay')}
          leaveLabel={t('leaveConfirm.close')}
          isLeaving={leaveLobby.isPending}
          onStay={() => setIsConfirmingLeave(false)}
          onLeave={leaveNow}
        />
      ) : (
        <ActionRow canWrap>
          <TableButton
            tone="paper"
            size="block"
            label={t('leave')}
            isBusy={leaveLobby.isPending}
            onPress={leave}
          >
            <GameIcon concept="ui.leave" size={20} />
          </TableButton>
          {isHost ? (
            <TableButton
              tone="paper"
              size="side"
              onPress={() => setBotDraft(draftFromLobby(settings, cache.table))}
            >
              <RobotFace colour={null} size={24} />
              {t('bots')}
            </TableButton>
          ) : null}
          {ownColour === null ? null : (
            <TableButton
              tone="paper"
              size="block"
              label={t('join.colour')}
              onPress={() => setIsColourOpen(true)}
            >
              <ColourDisc
                fill={paintPlayerColour(ownColour).body}
                ink={paintPlayerColour(ownColour).ink}
                size={30}
              />
            </TableButton>
          )}
          {isSpectator ? (
            <p className="text-ink-soft flex h-14 flex-1 items-center gap-2 text-sm" role="status">
              <GameIcon concept="ui.spectator" size={20} />
              {t('spectating')}
            </p>
          ) : (
            ownAction
          )}
        </ActionRow>
      )}
      {botDraft === null ? null : (
        <SheetPanel dim="light" label={t('bots')} onDismiss={() => setBotDraft(null)}>
          <SeatsEditor
            draft={botDraft}
            onChange={(change) => setBotDraft(change(botDraft))}
            canRemoveAt={(index) => canRemoveLobbySeat(botDraft, index, humanIndexes)}
            colourAt={(seat) =>
              predictRobotSheetColours(cache.table, botDraft.settings.seatCount).get(seat)
            }
            lockedSeats={humanIndexes.map((index) => ({
              index,
              name: cache.table.find((entry) => entry.seat === index + HOST_SEATS)?.nickname ?? '',
            }))}
          />
          {hasBotsFailed ? failure : null}
          <TableButton
            tone="primary"
            size="action"
            isBusy={changeLobby.isPending}
            onPress={() =>
              changeLobby.mutate(composeLobbyChange(botDraft), {
                onSuccess: () => setBotDraft(null),
              })
            }
          >
            <GameIcon concept="marker.accept" size={22} />
            {t('save')}
          </TableButton>
        </SheetPanel>
      )}
      {isQrOpen ? (
        <SheetPanel dim="light" label={t('qr.open')} onDismiss={() => setIsQrOpen(false)}>
          <InviteQrCode link={link} label={t('qr.code')} caption={formatJoinCode(cache.code)} />
        </SheetPanel>
      ) : null}
      {isColourOpen ? (
        <SheetPanel dim="light" label={t('join.colour')} onDismiss={() => setIsColourOpen(false)}>
          <ColourChoice
            chosen={ownColour}
            taken={listTakenColours(cache)}
            label={t('join.colour')}
            colourLabel={(colour) => t(selectColourLabelKey(colour))}
            onChoose={(colour) =>
              changeLobby.mutate({ colour }, { onSuccess: () => setIsColourOpen(false) })
            }
          />
          {hasColourFailed ? failure : null}
        </SheetPanel>
      ) : null}
    </PageShell>
  );
}
