import clsx from 'clsx';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { PLAYER_NAME_MAX_LENGTH } from '@domain/player-mark.core';
import { buildGameSearch } from '@site/lib/game-address.core';
import { sortNewestFirst } from '@site/lib/my-games.core';
import { useMe, useMyGames } from '@site/lib/queries/account.queries';
import { useCreateGame } from '@site/lib/queries/game.queries';
import { readRejectionCode } from '@site/lib/rejection-code.core';
import { selectCreateErrorKey, TABLE_GAP_KEYS } from '@site/lib/translation-keys.core';
import {
  canSeatAnother,
  replacePlayer,
  type RosterPlayer,
  seatAccount,
  seatPlayer,
  selectAbsentRegulars,
  selectFreeMark,
  selectNewSeatAvatar,
  selectTableGap,
  selectTypedSeat,
  unseatPlayer,
  withAccountFirst,
} from '@site/lib/roster.core';
import {
  hasRememberedExpansion,
  loadLastPirate,
  loadRegulars,
  saveHasExpansion,
  saveLastPirate,
  saveRegulars,
} from '@site/lib/roster.store';
import { Button } from '../atoms/Button';
import { ErrorNote } from '../atoms/ErrorNote';
import { Glyph } from '../atoms/Glyph';
import { ScrollList } from '../atoms/ScrollList';
import { ShipWindow } from '../atoms/ShipWindow';
import { TextInput } from '../atoms/TextInput';
import { ExpansionSwitch } from '../molecules/ExpansionSwitch';
import { RosterMark } from '../molecules/RosterMark';
import { focusWhenPainted } from '../../lib/focus-when-painted.adapter';
import { AccountSheet } from './AccountSheet';
import { JoinGameForm } from './JoinGameForm';
import { MyGamesSheet } from './MyGamesSheet';
import { PirateSheet } from './PirateSheet';

// @FollowsBlueprint organism-form-of-closed-choices
export function HomeScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createGame = useCreateGame();
  const [regulars] = useState(loadRegulars);
  const [lastPirate, setLastPirate] = useState(loadLastPirate);
  const [hasExpansion, setHasExpansion] = useState(hasRememberedExpansion);
  const [table, setTable] = useState<readonly RosterPlayer[]>([]);
  const [isNaming, setIsNaming] = useState(false);
  const [editedSeat, setEditedSeat] = useState<number | null>(null);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isGamesOpen, setIsGamesOpen] = useState(false);
  const account = useMe().data ?? null;
  const myGames = useMyGames(account !== null);

  const accountSeat = seatAccount(account, regulars);
  const seated = withAccountFirst(accountSeat, table);
  const absentRegulars = selectAbsentRegulars(regulars, seated);
  const tableGap = selectTableGap(seated, hasExpansion);
  const canAdd = canSeatAnother(seated, hasExpansion);
  const isNameFieldShown = isNaming && canAdd;
  // eslint-disable-next-line borso/no-default-on-unread-data -- the button of the past games is drawn once there is one, no sentence says there is none
  const recentGames = sortNewestFirst(myGames.data ?? []);
  const shownRejection = isNameFieldShown ? null : readRejectionCode(createGame.error);
  const edited = editedSeat === null ? undefined : table[editedSeat];

  const nameForm = useForm({
    defaultValues: { name: '' },
    onSubmit: ({ value, formApi }) => {
      const typed = selectTypedSeat(value.name, regulars, lastPirate, seated);
      setTable(seatPlayer(table, typed, hasExpansion));
      focusWhenPainted(`[aria-label="${CSS.escape(t('home.editPlayer', { name: typed.name }))}"]`);
      formApi.reset();
      setIsNaming(false);
      if (createGame.isError) createGame.reset();
    },
  });

  const startGame = () => {
    createGame.mutate(
      { players: seated, isFirstSeatMine: account !== null, hasExpansion },
      {
        onSuccess: (game) => {
          saveRegulars(seated);
          void navigate(buildGameSearch(game.joinCode, 'invite'));
        },
        onError: () => {
          setIsNaming(false);
        },
      },
    );
  };

  return (
    <div className="mx-auto flex h-svh w-full max-w-lg flex-col gap-4 pt-14 pb-6 sideways:max-w-2xl short:gap-3 short:pt-3 short:pb-3">
      <h1
        className={clsx(
          'm-0 text-center font-display text-6xl leading-none short:text-5xl font-normal text-gilt',
          (isNameFieldShown || shownRejection !== null) && 'sideways:sr-only',
        )}
      >
        {t('appName')}
      </h1>

      <ShipWindow>
        <ScrollList className="grid snap-y snap-proximity grid-cols-4 content-start gap-x-1 gap-y-3 scroll-py-4 px-1.25 py-3">
          {accountSeat === null ? null : (
            <RosterMark
              player={accountSeat}
              isSeated
              label={t('account.title')}
              onPress={() => {
                setIsAccountOpen(true);
              }}
            />
          )}
          {table.map((player, seat) => (
            <RosterMark
              key={seat}
              player={player}
              isSeated
              label={t('home.editPlayer', { name: player.name })}
              onPress={() => {
                setEditedSeat(seat);
              }}
            />
          ))}
          {canAdd
            ? absentRegulars.map((regular) => (
                <RosterMark
                  key={regular.name}
                  player={regular}
                  isSeated={false}
                  label={t('home.addRegular', { name: regular.name })}
                  onPress={() => {
                    setTable(seatPlayer(table, regular, hasExpansion));
                  }}
                />
              ))
            : null}
          {canAdd ? (
            <li className="flex min-h-22.5 snap-start flex-col items-center">
              <Button
                variant="dashed"
                aria-label={t('home.addPlayer')}
                aria-expanded={isNaming}
                onClick={() => {
                  setIsNaming(true);
                }}
              >
                <Glyph name="plus" className="size-6.5" />
              </Button>
            </li>
          ) : null}
        </ScrollList>
      </ShipWindow>

      {isNameFieldShown ? (
        <form
          className="m-0 flex gap-2 px-4"
          onSubmit={(event) => {
            event.preventDefault();
            void nameForm.handleSubmit();
          }}
        >
          <nameForm.Field name="name">
            {(field) => (
              <label className="flex min-w-0 flex-1">
                <span className="sr-only">{t('home.playerName')}</span>
                <TextInput
                  // eslint-disable-next-line jsx-a11y-js/no-autofocus -- the field appears because the player just tapped the add button, so the keyboard is what they asked for
                  autoFocus
                  value={field.state.value}
                  maxLength={PLAYER_NAME_MAX_LENGTH}
                  placeholder={t('home.playerName')}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                  className="flex-1"
                />
              </label>
            )}
          </nameForm.Field>
          <Button type="submit" variant="outline" aria-label={t('home.confirmName')}>
            <Glyph name="check" strokeWidth={2.5} />
          </Button>
        </form>
      ) : null}

      <div className="flex flex-col gap-4 px-4 short:gap-3">
        <ErrorNote code={shownRejection} selectKey={selectCreateErrorKey} />
        <div className="flex flex-col gap-4 short:gap-3 sideways:flex-row sideways:items-end sideways:gap-2">
          <div className="sideways:min-w-0 sideways:flex-1">
            <p
              role="status"
              className="m-0 text-center text-sm leading-7 text-muted-2 short:text-xs short:leading-5"
            >
              {tableGap === null
                ? null
                : t(TABLE_GAP_KEYS[tableGap.kind], { limit: tableGap.limit })}
            </p>
            <div className="flex gap-2">
              <ExpansionSwitch
                isOn={hasExpansion}
                onChange={(isOn) => {
                  setHasExpansion(isOn);
                  saveHasExpansion(isOn);
                }}
              />
              <Button
                variant="primary"
                disabled={tableGap !== null || createGame.isPending}
                onClick={startGame}
                className="flex-1"
              >
                <Glyph name="play" />
                {t('home.play')}
              </Button>
            </div>
          </div>

          <JoinGameForm>
            {account === null ? (
              <Button
                variant="surface"
                size="large"
                aria-label={t('account.title')}
                onClick={() => {
                  setIsAccountOpen(true);
                }}
              >
                <Glyph name="key" />
              </Button>
            ) : null}
            {recentGames.length === 0 ? null : (
              <Button
                variant="surface"
                size="large"
                aria-label={t('account.myGames')}
                title={t('account.myGames')}
                onClick={() => {
                  setIsGamesOpen(true);
                }}
              >
                <Glyph name="history" />
              </Button>
            )}
          </JoinGameForm>
        </div>
      </div>

      {isAccountOpen ? (
        <AccountSheet
          account={accountSeat}
          suggestedMark={{
            name: '',
            ...selectFreeMark(table),
            avatar: selectNewSeatAvatar(lastPirate, table),
          }}
          onClose={() => {
            setIsAccountOpen(false);
            focusWhenPainted(`[aria-label="${CSS.escape(t('account.title'))}"]`);
          }}
        />
      ) : null}

      {isGamesOpen ? (
        <MyGamesSheet
          games={recentGames}
          onOpen={(code) => {
            void navigate(buildGameSearch(code, null));
          }}
          onClose={() => {
            setIsGamesOpen(false);
            focusWhenPainted(`[aria-label="${CSS.escape(t('account.myGames'))}"]`);
          }}
        />
      ) : null}

      {edited === undefined || editedSeat === null ? null : (
        <PirateSheet
          key={editedSeat}
          player={edited}
          notice={null}
          onChange={(player) => {
            setTable(replacePlayer(table, editedSeat, player));
            setLastPirate(player.avatar);
            saveLastPirate(player.avatar);
          }}
          onRemove={() => {
            setTable(unseatPlayer(table, editedSeat));
            setEditedSeat(null);
          }}
          onClaim={null}
          onClose={() => {
            setEditedSeat(null);
          }}
        />
      )}
    </div>
  );
}
