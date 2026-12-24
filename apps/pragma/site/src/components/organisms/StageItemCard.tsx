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
import { selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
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

const FIELD_CLASS =
  'flex min-w-0 flex-col gap-1 [@media(height<38rem)]:flex-row [@media(height<38rem)]:items-center [@media(height<38rem)]:gap-2';
const NAME_CLASS_BY_SIZE = {
  regular: 'text-title',
  long: 'text-body leading-tight font-medium',
  longest: 'text-meta',
} as const satisfies Readonly<Record<TitleSize, string>>;
const ROW_CLASS_BY_SIZE = {
  regular: 'text-body',
  long: 'text-meta leading-tight',
  longest: 'text-meta leading-tight',
} as const satisfies Readonly<Record<TitleSize, string>>;
const CONNECTED_ROW_CLASS =
  'relative isolate flex items-center gap-3 border-b border-rule ' +
  '[@media(height<38rem)]:grid [@media(height<38rem)]:overflow-clip [@media(height<38rem)]:min-h-11 [@media(height<38rem)]:grid-cols-[minmax(0,1fr)_auto] [@media(height<38rem)]:content-center [@media(height<38rem)]:gap-y-0';
const CONNECTED_DETAIL_CLASS =
  'max-w-2/5 text-meta text-ink-soft [@media(height<38rem)]:row-start-2 [@media(height<38rem)]:leading-tight [@media(height<38rem)]:max-w-none';
const CONNECTED_CHEVRON_CLASS =
  'shrink-0 text-ink-faint [@media(height<38rem)]:col-start-2 [@media(height<38rem)]:row-span-2 [@media(height<38rem)]:row-start-1';
const FIELD_LABEL_CLASS =
  'text-label whitespace-nowrap font-medium tracking-wider uppercase text-ink-soft';

function Detail({ label, text }: DetailProps): JSX.Element | null {
  if (text === null) return null;
  return (
    <div className="flex items-baseline gap-2">
      <dt className={composeClassName('shrink-0', FIELD_LABEL_CLASS)}>{label}</dt>
      <dd className="m-0 min-w-0 flex-1">
        <ReadableText name={label} text={text} fit="one-line-when-short" className="text-meta" />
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
      <h2
        className={composeClassName(
          'm-0 min-w-0 font-display text-ink',
          NAME_CLASS_BY_SIZE[selectTitleSize(item.label)],
        )}
      >
        {item.label}
      </h2>
      {item.model === null ? null : (
        <ReadableText
          name={item.label}
          text={item.model}
          fit="one-line-when-short"
          className="text-meta text-ink-soft"
        />
      )}
    </div>
  );
  return (
    <article
      aria-label={item.label}
      className="flex min-h-0 flex-col gap-2 [@media(height<38rem)]:gap-1"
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
        <div className="grid grid-cols-2 gap-3 border-y border-rule py-2 [@media(height<38rem)]:grid-cols-[minmax(0,1fr)_auto] [@media(height<38rem)]:py-1">
          <div className={FIELD_CLASS}>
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
          <div className={FIELD_CLASS}>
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
        <section className="flex min-h-16 flex-col">
          <h3 className={composeClassName('m-0', FIELD_LABEL_CLASS)}>
            {t('gear.stage.connected')}
          </h3>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- the objects an item is connected to, the one list of the card
            className="m-0 min-h-0 list-none overflow-y-auto p-0"
          >
            {props.connectedItems.map((connected) => (
              <li key={connected.id} className={CONNECTED_ROW_CLASS}>
                <ListRow
                  isChevronShown={false}
                  isCoveringItsRow
                  onClick={() => props.onSelect(connected.id)}
                  className="min-w-0 flex-1 [@media(height<38rem)]:min-h-0"
                >
                  <span
                    className={composeClassName(
                      'min-w-0 flex-1',
                      ROW_CLASS_BY_SIZE[selectTitleSize(connected.label)],
                    )}
                  >
                    {connected.label}
                  </span>
                </ListRow>
                <ReadableText
                  name={connected.label}
                  text={formatItemDetail(connected)}
                  fit="one-line-when-short"
                  className={CONNECTED_DETAIL_CLASS}
                />
                <Icon name="chevR" className={CONNECTED_CHEVRON_CLASS} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
