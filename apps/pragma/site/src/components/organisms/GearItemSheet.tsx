/** @Feature sessions */

import {
  DEFAULT_GEAR_STATUS,
  type GearHolding,
  keepHoldingOfPresentMember,
} from '@domain/gear-status.core';
import { GEAR_ITEM_LABEL_MAX_LENGTH } from '@domain/input-limits.core';
import type { StageObject } from '@domain/stage-plot.core';
import { useForm } from '@tanstack/react-form';
import type { ParseKeys } from 'i18next';
import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RadioButton, RadioField, RadioGroup } from 'react-aria-components';
import {
  type ChannelChoice,
  formatChannelOption,
  selectChannelChoice,
  NO_CHANNEL_CHOICE,
  readChannelChoice,
} from '../../routes/sessions/gear-channel.core';
import {
  type GearLabelRefusal,
  gearHoldingChoiceKey,
  readGearHoldingChoice,
  selectGearLabelRefusal,
} from '../../routes/sessions/gear-page.core';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { Select } from '../atoms/Select';
import { MemberChip } from '../molecules/MemberChip';
import { Sheet } from '../molecules/Sheet';

export interface GearItemSheetMember {
  readonly id: string;
  readonly firstName: string;
  readonly color: string;
}

export interface GearItemDraft {
  readonly label: string;
  readonly holding: GearHolding;
  readonly stageObject: StageObject | null;
}

export interface GearItemSheetProps {
  readonly members: readonly GearItemSheetMember[] | undefined;
  readonly channels: readonly ChannelChoice[];
  readonly initial: GearItemDraft | null;
  readonly onSave: (draft: GearItemDraft) => Promise<void>;
  readonly onDelete: (() => Promise<void>) | null;
  readonly onClose: () => void;
}

const LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';
const FIELDS_CLASS =
  'flex flex-col gap-4.5 [@media(height<32rem)]:grid [@media(height<32rem)]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]';
const FIELD_GROUP_CLASS = 'flex min-w-0 flex-col gap-2.5';
const REFUSAL_KEY: Readonly<Record<GearLabelRefusal, ParseKeys>> = {
  empty: 'gear.refusal.empty',
  'too-long': 'gear.refusal.tooLong',
};
const EMPTY_DRAFT: GearItemDraft = {
  label: '',
  holding: { status: DEFAULT_GEAR_STATUS, memberId: null },
  stageObject: null,
};
const RADIO_CLASS =
  'flex size-11 cursor-pointer items-center justify-center rounded-pill border-2 border-transparent text-ink-soft ' +
  'data-selected:border-ink data-focus-visible:outline-3 data-focus-visible:outline-focus';

function HolderRadio({
  value,
  label,
  children,
}: {
  readonly value: string;
  readonly label: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <RadioField value={value} aria-label={label}>
      <RadioButton className={RADIO_CLASS}>{children}</RadioButton>
    </RadioField>
  );
}

// @FollowsBlueprint organism-form-sharing-the-domain-rule
export function GearItemSheet({
  members,
  channels,
  initial,
  onSave,
  onDelete,
  onClose,
}: GearItemSheetProps): JSX.Element {
  const { t } = useTranslation();
  const [messageKey, setMessageKey] = useState<ParseKeys | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const draft = initial ?? EMPTY_DRAFT;
  const readHolding = (holderChoice: string): GearHolding => {
    const holding = readGearHoldingChoice(holderChoice);
    if (members === undefined) return holding;
    return keepHoldingOfPresentMember(holding, new Set(members.map(({ id }) => id)));
  };
  const form = useForm({
    defaultValues: {
      label: draft.label,
      holderChoice: gearHoldingChoiceKey(draft.holding),
      channelChoice: selectChannelChoice(draft.stageObject),
    },
    onSubmit: async ({ value }) => {
      const refusal = selectGearLabelRefusal(value.label);
      setMessageKey(refusal === null ? null : REFUSAL_KEY[refusal]);
      if (refusal !== null) return;
      await onSave({
        label: value.label.trim(),
        holding: readHolding(value.holderChoice),
        stageObject: readChannelChoice(value.channelChoice, draft.stageObject),
      });
    },
  });
  const deleteItem = async (remove: () => Promise<void>): Promise<void> => {
    // eslint-disable-next-line borso/no-hand-kept-wait -- the sheet opens on one item, and its answer closes it
    setIsDeleting(true);
    try {
      await remove();
    } catch {
      setIsDeleting(false);
    }
  };
  const title = t(initial === null ? 'gear.add' : 'gear.editTitle');

  return (
    <Sheet
      title={title}
      label={title}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit().catch(() => undefined);
      }}
      footer={
        <>
          {onDelete === null ? null : (
            <Button
              icon="trash"
              variant="secondary"
              size="lg"
              disabled={isDeleting}
              onClick={() => void deleteItem(onDelete)}
            >
              {t('common.delete')}
            </Button>
          )}
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button
                icon={initial === null ? 'plus' : 'check'}
                type="submit"
                variant="primary"
                size="lg"
                disabled={isSubmitDisabled(!isDeleting, isSubmitting)}
              >
                {t(initial === null ? 'common.add' : 'common.save')}
              </Button>
            )}
          </form.Subscribe>
        </>
      }
    >
      <div className={FIELDS_CLASS}>
        <div className={FIELD_GROUP_CLASS}>
          <label className={LABEL_CLASS} htmlFor="gear-item-label">
            {t('gear.item')}
          </label>
          <form.Field name="label">
            {(field) => (
              <Input
                id="gear-item-label"
                data-sheet-focus
                type="text"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                maxLength={GEAR_ITEM_LABEL_MAX_LENGTH}
              />
            )}
          </form.Field>
          <form.Field name="holderChoice">
            {(field) => (
              <RadioGroup
                aria-label={t('gear.holderLegend')}
                value={gearHoldingChoiceKey(readHolding(field.state.value))}
                onChange={field.handleChange}
                orientation="horizontal"
                className="m-0 mt-2 flex flex-wrap items-center gap-1.5"
              >
                <HolderRadio value="to_find" label={t('gear.status.to_find')}>
                  <Icon name="pending" size="lg" />
                </HolderRadio>
                <HolderRadio value="asked_of_venue" label={t('gear.status.asked_of_venue')}>
                  <Icon name="venue" size="lg" />
                </HolderRadio>
                <span aria-hidden="true" className="mx-0.5 h-7 w-px bg-rule" />
                {members?.map((member) => (
                  <HolderRadio
                    key={member.id}
                    value={member.id}
                    label={t('gear.memberHas', { name: member.firstName })}
                  >
                    <MemberChip
                      memberName={member.firstName}
                      memberColor={member.color}
                      size="md"
                    />
                  </HolderRadio>
                ))}
              </RadioGroup>
            )}
          </form.Field>
        </div>
        <div className={FIELD_GROUP_CLASS}>
          <label className={LABEL_CLASS} htmlFor="gear-item-channel">
            {t('gear.channelField.label')}
          </label>
          <form.Field name="channelChoice">
            {(field) => (
              <Select
                id="gear-item-channel"
                value={field.state.value}
                options={[
                  { value: NO_CHANNEL_CHOICE, label: t('gear.channelField.none') },
                  ...channels.map(({ source, channels: sourceChannels, sourceNameKey }) => ({
                    value: source,
                    label: formatChannelOption(
                      sourceChannels,
                      t(sourceNameKey, { channel: sourceChannels }),
                    ),
                  })),
                ]}
                onSelect={field.handleChange}
                onBlur={field.handleBlur}
              />
            )}
          </form.Field>
          {messageKey === null ? null : (
            <p className="m-0 text-meta text-danger" role="alert">
              {t(messageKey)}
            </p>
          )}
        </div>
      </div>
    </Sheet>
  );
}
