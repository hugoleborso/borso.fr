import {
  selectColourLabelKey,
  selectModeLabelKey,
  selectShareOutcomeLabelKey,
  type ShareOutcome,
} from '@site/lib/game-labels.core';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { ColourChoice } from '@site/components/molecules/ColourChoice';
import { IconButton } from '@site/components/molecules/IconButton';
import { LobbySeatRow } from '@site/components/molecules/LobbySeatRow';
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
  isViewerReady,
  listTakenColours,
  type LobbySeat,
  projectLobbySeats,
  selectViewerSeat,
} from '@site/lib/lobby-screen.core';
import { goBack } from '@site/lib/navigation.store';
import { useSeatName } from '@site/lib/player-name.hook';
import { useChangeLobby, useStartGame } from '@site/lib/queries/game.queries';
import { copyToClipboard, shareLink } from '@site/lib/share.adapter';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface LobbyScreenProps {
  readonly cache: GameCache;
  readonly token: string | null;
}

const HOST_SEATS = 1;

const MODE_CONCEPT = { classic: 'ui.mode-classic', rush: 'ui.mode-rush' } as const;

const QR_QUIET_ZONE_MODULES = 2;
const QR_DARK_MODULE = '#33210f';
const QR_LIGHT_MODULE = '#fffbf0';

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function LobbyScreen({ cache, token }: LobbyScreenProps) {
  const { t } = useTranslation('lobby');
  const nameSeat = useSeatName();
  const changeLobby = useChangeLobby(cache.code, token);
  const startGame = useStartGame(cache.code, token);
  const [botDraft, setBotDraft] = useState<GameDraft | null>(null);
  const [isColourOpen, setIsColourOpen] = useState(false);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [shared, setShared] = useState<ShareOutcome | null>(null);
  const own = selectViewerSeat(cache);
  const isHost = own === cache.hostSeat;
  const isSpectator = own === null;
  const seats = projectLobbySeats(cache);
  const { settings } = cache.view;
  const link = composeInvitationLink(window.location.origin, cache.code);
  const humanIndexes = listHumanGuestIndexes(cache.table);
  const ownColour = cache.table.find((entry) => entry.seat === own)?.colour ?? null;
  const isReady = isViewerReady(cache);

  const readSeatName = (seat: LobbySeat) => {
    if (seat.presence === 'open') return t('waiting');
    return nameSeat(seat);
  };
  const share = async () => setShared(await shareLink({ title: t('share.title'), url: link }));
  const copy = async () => setShared(await copyToClipboard(cache.code));

  const ownAction = isHost ? (
    <TableButton
      tone="primary"
      size="wide"
      isDisabled={!canStartGame(cache) || startGame.isPending}
      onPress={() => startGame.mutate()}
    >
      <GameIcon concept="ui.start" size={22} />
      {t('start')}
    </TableButton>
  ) : (
    <TableButton
      tone={isReady ? 'plain' : 'primary'}
      size="wide"
      isPressed={isReady}
      isDisabled={changeLobby.isPending}
      onPress={() => changeLobby.mutate({ ready: !isReady })}
    >
      <GameIcon concept={isReady ? 'ui.waiting' : 'marker.accept'} size={20} />
      {isReady ? t('waitingHost') : t('ready')}
    </TableButton>
  );

  return (
    <div className="bg-paper flex h-full flex-col gap-2 p-2 pb-safe sm:mx-auto sm:w-full sm:max-w-md">
      <header className="flex min-h-14 shrink-0 items-center gap-3">
        <IconButton concept="ui.back" label={t('back')} onPress={() => goBack({ name: 'home' })} />
        <h1 className="font-display min-w-0 flex-1 truncate text-2xl">{t('title')}</h1>
        <span className="bg-parchment rounded-panel shadow-button flex min-h-11 items-center gap-1.5 px-3 text-sm">
          <GameIcon concept={MODE_CONCEPT[settings.mode]} size={16} />
          {t('modeAndTarget', {
            mode: t(selectModeLabelKey(settings.mode)),
            points: settings.pointTarget,
          })}
        </span>
      </header>
      <TableCard isHighlighted>
        <p className="font-display text-center text-5xl tracking-wider" aria-label={t('code')}>
          {formatJoinCode(cache.code)}
        </p>
        {isHost ? (
          <div className="flex gap-2">
            <TableButton tone="primary" size="bar" onPress={() => void share()}>
              <GameIcon concept="ui.share" size={20} />
              {t('share.button')}
            </TableButton>
            <TableButton
              tone="plain"
              size="square"
              className="h-13 w-13"
              label={t('qr.open')}
              onPress={() => setIsQrOpen(true)}
            >
              <QrCode aria-hidden="true" className="size-6" />
            </TableButton>
          </div>
        ) : (
          <TableButton tone="plain" size="wide" onPress={() => void copy()}>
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
      <h2 className="text-ink-soft text-sm">
        {t('players', { seated: countSeated(cache), total: settings.seatCount })}
      </h2>
      <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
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
      {startGame.isError || changeLobby.isError ? (
        <p className="text-no text-sm">{t('failed')}</p>
      ) : null}
      <div className="flex shrink-0 gap-2">
        {isHost ? (
          <TableButton
            tone="plain"
            size="wide"
            className="max-w-36"
            onPress={() => setBotDraft(draftFromLobby(settings, cache.table))}
          >
            <GameIcon concept="marker.bot" size={20} />
            {t('bots')}
          </TableButton>
        ) : (
          <IconButton
            concept="ui.leave"
            label={t('leave')}
            size="square"
            onPress={() => goBack({ name: 'home' })}
          />
        )}
        {ownColour === null ? null : (
          <button
            type="button"
            aria-label={t('join.colour')}
            onClick={() => setIsColourOpen(true)}
            className="pressable bg-parchment rounded-panel shadow-button flex h-14 w-14 shrink-0 items-center justify-center"
          >
            <ColourDisc
              fill={paintPlayerColour(ownColour).body}
              ink={paintPlayerColour(ownColour).ink}
              size={34}
            />
          </button>
        )}
        {isSpectator ? (
          <p
            className="text-ink-soft flex min-h-14 flex-1 items-center gap-2 text-sm"
            role="status"
          >
            <GameIcon concept="ui.spectator" size={20} />
            {t('spectating')}
          </p>
        ) : (
          ownAction
        )}
      </div>
      {botDraft === null ? null : (
        <SheetPanel label={t('bots')} onDismiss={() => setBotDraft(null)}>
          <SeatsEditor
            draft={botDraft}
            onChange={(change) => setBotDraft(change(botDraft))}
            canRemoveAt={(index) => canRemoveLobbySeat(botDraft, index, humanIndexes)}
            lockedSeats={humanIndexes.map((index) => ({
              index,
              name: cache.table.find((entry) => entry.seat === index + HOST_SEATS)?.nickname ?? '',
            }))}
          />
          <TableButton
            tone="primary"
            size="wide"
            isDisabled={changeLobby.isPending}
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
        <SheetPanel label={t('qr.open')} onDismiss={() => setIsQrOpen(false)}>
          <figure className="flex flex-col items-center gap-2">
            <QRCodeSVG
              value={link}
              level="M"
              marginSize={QR_QUIET_ZONE_MODULES}
              fgColor={QR_DARK_MODULE}
              bgColor={QR_LIGHT_MODULE}
              role="img"
              aria-label={t('qr.code')}
              className="rounded-panel block h-auto w-full max-w-64"
            />
            <figcaption className="font-display text-center text-2xl tracking-wider">
              {formatJoinCode(cache.code)}
            </figcaption>
          </figure>
        </SheetPanel>
      ) : null}
      {isColourOpen ? (
        <SheetPanel label={t('join.colour')} onDismiss={() => setIsColourOpen(false)}>
          <ColourChoice
            chosen={ownColour}
            taken={listTakenColours(cache)}
            label={t('join.colour')}
            colourLabel={(colour) => t(selectColourLabelKey(colour))}
            onChoose={(colour) =>
              changeLobby.mutate({ colour }, { onSuccess: () => setIsColourOpen(false) })
            }
          />
        </SheetPanel>
      ) : null}
    </div>
  );
}
