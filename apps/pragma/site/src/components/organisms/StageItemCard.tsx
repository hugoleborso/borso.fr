/** @Feature sessions */

import type { GearHolding } from '@domain/gear-status.core';
import { isFixedStageObject } from '@domain/stage-plot.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CHANNEL_LABEL_KEY,
  formatItemDetail,
  type StageGearItem,
  type StageMember,
} from '../../routes/sessions/gear-stage.core';
import { listStageChannels, selectChannelKind } from '../../lib/stage-wiring.core';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { HolderSelect } from '../molecules/HolderSelect';
import { InstalledCheckbox } from '../molecules/InstalledCheckbox';
import { ReadableText } from '../molecules/ReadableText';
import { ListRow } from '../molecules/ListRow';

export interface StageCardItem extends StageGearItem {
  readonly placement: string | null;
  readonly note: string | null;
}

export interface StageItemCardProps {
  readonly item: StageCardItem;
  readonly cableMetres: number | null;
  readonly connectedItems: readonly StageGearItem[];
  readonly members: readonly StageMember[];
  readonly venueName: string;
  readonly isOverStage?: boolean;
  readonly onSelect: (itemId: string) => void;
  readonly onShowWholeList: () => void;
  readonly onHoldingChange: (holding: GearHolding) => void;
  readonly onInstalledChange: (isInstalled: boolean) => void;
  readonly onEdit: () => void;
}

interface DetailProps {
  readonly label: string;
  readonly text: string | null;
}

const FIELD_LABEL_CLASS = 'text-label font-medium tracking-wider uppercase text-ink-soft';

function Detail({ label, text }: DetailProps): JSX.Element | null {
  if (text === null) return null;
  return (
    <div className="flex items-baseline gap-2">
      <dt className={composeClassName('shrink-0', FIELD_LABEL_CLASS)}>{label}</dt>
      <dd className="m-0 min-w-0 flex-1">
        <ReadableText name={label} text={text} className="text-meta" />
      </dd>
    </div>
  );
}

// @FollowsBlueprint organism-presentational
export function StageItemCard(props: StageItemCardProps): JSX.Element {
  const { t } = useTranslation();
  const { item, isOverStage = false } = props;
  const channels = listStageChannels(item.stageObject);
  const isFixed = isFixedStageObject(item.stageObject);
  const lengthText =
    props.cableMetres === null ? null : t('gear.stage.metres', { count: props.cableMetres });
  const name = (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <h2 className="m-0 min-w-0 font-display text-title text-ink">{item.label}</h2>
      {item.model === null ? null : (
        <ReadableText name={item.label} text={item.model} className="text-meta text-ink-soft" />
      )}
    </div>
  );
  return (
    <article
      aria-label={item.label}
      className={composeClassName('flex flex-col gap-2', isOverStage && 'min-h-0')}
    >
      {isOverStage ? (
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1 pt-1.5">{name}</div>
          {isFixed ? null : (
            <IconButton icon="edit" label={t('common.edit')} onClick={props.onEdit} />
          )}
          <IconButton
            icon="close"
            label={t('common.close')}
            className="-mr-2"
            onClick={props.onShowWholeList}
          />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <Button icon="chevL" variant="quiet" className="-ml-3" onClick={props.onShowWholeList}>
              {t('gear.stage.backToList')}
            </Button>
            {isFixed ? null : (
              <Button icon="edit" onClick={props.onEdit}>
                {t('common.edit')}
              </Button>
            )}
          </div>
          {name}
        </>
      )}
      {channels.length === 0 ? null : (
        <div className="flex flex-wrap gap-1.5">
          {channels.map((channel) => (
            <Chip key={channel} size="sm">
              {t(CHANNEL_LABEL_KEY[selectChannelKind(channel)], { channel })}
            </Chip>
          ))}
        </div>
      )}
      {isFixed ? null : (
        <div className="grid grid-cols-2 gap-3 border-y border-rule py-2">
          <div className="flex flex-col gap-1">
            <span aria-hidden="true" className={FIELD_LABEL_CLASS}>
              {t('gear.holderLegend')}
            </span>
            <HolderSelect
              label={t('gear.stage.holderOf', { label: item.label })}
              holding={item}
              members={props.members}
              venueName={props.venueName}
              onChange={props.onHoldingChange}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span aria-hidden="true" className={FIELD_LABEL_CLASS}>
              {t('gear.stage.installed')}
            </span>
            <InstalledCheckbox
              label={t('gear.stage.isInstalled', { label: item.label })}
              isInstalled={item.isInstalled}
              onChange={props.onInstalledChange}
            />
          </div>
        </div>
      )}
      <dl className="m-0 flex flex-col gap-1">
        <Detail label={t('gear.stage.placement')} text={item.placement} />
        <Detail label={t('gear.stage.length')} text={lengthText} />
        <Detail label={t('gear.stage.note')} text={item.note} />
      </dl>
      {props.connectedItems.length === 0 ? null : (
        <section className={composeClassName('flex flex-col', isOverStage && 'min-h-16')}>
          <h3 className={composeClassName('m-0', FIELD_LABEL_CLASS)}>
            {t('gear.stage.connected')}
          </h3>
          <ul
            className={composeClassName(
              'm-0 list-none p-0',
              // eslint-disable-next-line borso/no-vertical-scroll-container -- the objects an item is connected to, the one list of the full screen stage
              isOverStage && 'min-h-0 overflow-y-auto',
            )}
          >
            {props.connectedItems.map((connected) => (
              <li
                key={connected.id}
                className="relative isolate flex items-center gap-3 border-b border-rule"
              >
                <ListRow
                  isChevronShown={false}
                  isCoveringItsRow
                  onClick={() => props.onSelect(connected.id)}
                  className="min-w-0 flex-1"
                >
                  <span className="min-w-0 flex-1 text-body">{connected.label}</span>
                </ListRow>
                <ReadableText
                  name={connected.label}
                  text={formatItemDetail(connected)}
                  className="max-w-2/5 text-meta text-ink-soft"
                />
                <Icon name="chevR" className="shrink-0 text-ink-faint" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
