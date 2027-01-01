import { useForm } from '@borso/shared/form/form';
import { MAXIMUM_NICKNAME_LENGTH } from '@domain/game-settings.types';
import { predictSeatColours } from '@domain/seat-colour.core';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PageShell } from '@site/components/atoms/PageShell';
import { StepDots } from '@site/components/atoms/StepDots';
import { TableButton } from '@site/components/atoms/TableButton';
import { TextField } from '@site/components/atoms/TextField';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { SeatsEditor } from '@site/components/organisms/SeatsEditor';
import { useMe } from '@site/lib/account/account.queries';
import { loadProfile } from '@site/lib/device-profile.store';
import { canRemoveSeat, composeCreateBody, shuffleGuestSeats } from '@site/lib/game-draft.core';
import { updateDraft, useGameDraft } from '@site/lib/game-draft.store';
import { goBack, navigateTo, replaceWith } from '@site/lib/navigation.store';
import { useCreateGame } from '@site/lib/queries/game.queries';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useTranslation } from 'react-i18next';

const HOST_COLOUR = 'red';

// @FollowsBlueprint organism-form-of-closed-choices
export function CreateSeatsScreen() {
  const { t } = useTranslation('lobby');
  const draft = useGameDraft();
  const createGame = useCreateGame();
  const account = useMe();
  // eslint-disable-next-line borso/no-default-on-unread-data -- red is the colour a host without an account plays, and the server deals the real one
  const hostColour = account.data?.colour ?? HOST_COLOUR;
  const hostPaint = paintPlayerColour(hostColour);
  const seatColours = predictSeatColours(draft.settings.seatCount, [
    { seat: 0, colour: hostColour },
  ]);

  const form = useForm({
    defaultValues: { nickname: loadProfile().nickname },
    onSubmit: ({ value }) => {
      createGame.mutate(composeCreateBody(draft, value.nickname), {
        onSuccess: (cache) => {
          replaceWith({ name: 'home' });
          navigateTo({ name: 'game', code: cache.code });
        },
      });
    },
  });

  return (
    <PageShell isScrollable canTighten>
      <ScreenHeader
        title={t('seats.title')}
        backLabel={t('back')}
        onBack={() => goBack({ name: 'create-rules' })}
        aside={<StepDots count={2} current={1} />}
      />
      <div className="flex flex-1 flex-col gap-[5px] short:gap-[3px]">
        <div className="bg-panel-face rounded-panel shadow-panel flex min-h-16 items-center gap-2 overflow-hidden py-1.5 short:min-h-13 short:py-px pr-2 pl-2.5">
          <ColourDisc fill={hostPaint.body} ink={hostPaint.ink} size={40}>
            <GameIcon concept="ui.host" size={20} />
          </ColourDisc>
          <div className="min-w-0 flex-1">
            <form.Field name="nickname">
              {(field) => (
                <TextField
                  value={field.state.value}
                  label={t('seats.nickname')}
                  placeholder={t('seats.nicknamePlaceholder')}
                  onChange={field.handleChange}
                  maxLength={MAXIMUM_NICKNAME_LENGTH}
                  isRequired
                />
              )}
            </form.Field>
          </div>
        </div>
        <SeatsEditor
          draft={draft}
          onChange={updateDraft}
          canRemoveAt={() => canRemoveSeat(draft)}
          colourAt={(seat) => seatColours.get(seat)}
          onShuffle={() =>
            updateDraft((current) =>
              shuffleGuestSeats(current, (count) => Math.floor(Math.random() * count)),
            )
          }
        />
      </div>
      {createGame.isError ? (
        <p role="alert" className="text-no text-sm">
          {t('failed')}
        </p>
      ) : null}
      <TableButton
        tone="primary"
        size="action"
        isBusy={createGame.isPending}
        onPress={() => void form.handleSubmit()}
      >
        <GameIcon concept="ui.open-lobby" size={22} />
        {t('seats.open')}
      </TableButton>
    </PageShell>
  );
}
