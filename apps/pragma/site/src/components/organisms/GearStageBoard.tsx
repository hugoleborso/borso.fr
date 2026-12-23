/** @Feature sessions */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import stageCables from '../../assets/stage-cables.json';
import { useCopyText } from '../../lib/copy-text.hook';
import { scrollPageToTop } from '../../lib/page-scroll.adapter';
import type { GearItemChange, GearItemRecord } from '../../lib/queries/gear-items.queries';
import { createStageBridge } from '../../lib/stage-bridge.adapter';
import { measureCableMetres } from '../../lib/stage-cable-path.core';
import { findStageCable } from '../../lib/stage-wiring.core';
import {
  findConsoleNote,
  findSelectedItem,
  formatChannelSheet,
  listChannelRows,
  listConnectedItems,
  listHolderTiles,
  listStageLabels,
  listStageRows,
  selectStageFocus,
  selectStageScenery,
  type StageLayer,
  type StageLayers,
  type StageMember,
} from '../../routes/sessions/gear-stage.core';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { IconButton } from '../atoms/IconButton';
import { EmptyState } from '../molecules/EmptyState';
import { HolderTileGroup } from '../molecules/HolderTileGroup';
import type { PageHeaderBack } from '../molecules/PageHeader';
import { type SectionTab, SectionTabs } from '../molecules/SectionTabs';
import { StageChannelList } from '../molecules/StageChannelList';
import { StageGearRow } from '../molecules/StageGearRow';
import { ConcertStage, type StageLoad } from './ConcertStage';
import { StageItemCard } from './StageItemCard';

export interface GearStageBoardProps {
  readonly items: readonly GearItemRecord[];
  readonly members: readonly StageMember[];
  readonly venueName: string | null;
  readonly back: PageHeaderBack;
  readonly onChange: (change: Omit<GearItemChange, 'sessionId'>) => void;
  readonly onOpenSheet: (item: GearItemRecord | null) => void;
}

type StageTab = 'gear' | 'channels';

const EVERY_LAYER: StageLayers = { cables: true, names: true, musicians: true };

// @FollowsBlueprint organism-presentational
export function GearStageBoard(props: GearStageBoardProps): JSX.Element {
  const { items, members, onChange, onOpenSheet } = props;
  const { t } = useTranslation();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [holderKey, setHolderKey] = useState<string | null>(null);
  const [isInstalledHidden, setIsInstalledHidden] = useState(false);
  const [tab, setTab] = useState<StageTab>('gear');
  const [layers, setLayers] = useState<StageLayers>(EVERY_LAYER);
  const [load, setLoad] = useState<StageLoad>('loading');
  const copyText = useCopyText();
  const select = (key: string | null): void => {
    setSelectedKey(key);
    scrollPageToTop();
  };
  const showOnStage = (key: string): void => {
    setTab('gear');
    select(key);
  };
  const [bridge] = useState(() =>
    createStageBridge({
      onPick: select,
      onReady: () => setLoad('ready'),
      onFailure: () => setLoad('failed'),
    }),
  );
  const venueName = props.venueName ?? t('gear.stage.venue');
  const selectedItem = findSelectedItem(items, selectedKey);
  const selectedCable = findStageCable(selectedItem?.stageObject ?? null);
  const focus = selectStageFocus(items, selectedItem, holderKey);
  const rows = listStageRows(items, { holderKey, isInstalledHidden });
  const tabs: readonly SectionTab<StageTab>[] = [
    { value: 'gear', label: t('gear.stage.gearTab'), icon: 'clipboard' },
    { value: 'channels', label: t('gear.stage.channelsTab'), icon: 'mic' },
  ];
  const filterByHolder = (pickedKey: string | null): void => {
    setHolderKey(pickedKey);
    bridge.fly('audience');
  };
  const toggleLayer = (layer: StageLayer): void =>
    setLayers({ ...layers, [layer]: !layers[layer] });

  const gearList = (
    <>
      <HolderTileGroup
        tiles={listHolderTiles(items, members)}
        venueName={venueName}
        pickedKey={holderKey}
        onPick={filterByHolder}
      />
      <div className="flex items-center justify-between gap-2">
        <Chip pressed={isInstalledHidden} onPress={() => setIsInstalledHidden(!isInstalledHidden)}>
          {t('gear.stage.hideInstalled')}
        </Chip>
        <IconButton
          icon="plus"
          variant="primary"
          label={t('gear.add')}
          onClick={() => onOpenSheet(null)}
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon="clipboard">{t('gear.stage.nothing')}</EmptyState>
      ) : (
        <ul className="m-0 list-none p-0">
          {rows.map((item) => (
            <StageGearRow
              key={item.id}
              item={item}
              members={members}
              venueName={venueName}
              onSelect={() => select(item.id)}
              onHoldingChange={(holding) => onChange({ id: item.id, ...holding })}
              onInstalledChange={(isInstalled) => onChange({ id: item.id, isInstalled })}
            />
          ))}
        </ul>
      )}
    </>
  );
  const channelRows = listChannelRows(items);
  const consoleNote = findConsoleNote(items);
  const copyChannels = (): void =>
    copyText.copy(
      formatChannelSheet({
        heading: t('gear.stage.channelsHeading', { concert: props.back.label }),
        note: consoleNote,
        rows: channelRows,
      }),
    );
  const channelList =
    channelRows.length === 0 ? (
      <EmptyState icon="clipboard">{t('gear.stage.noChannels')}</EmptyState>
    ) : (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" icon="copy" onClick={copyChannels}>
            {t('gear.stage.copyChannels')}
          </Button>
          {copyText.feedback === null ? null : (
            <p
              role={copyText.feedback === 'copied' ? 'status' : 'alert'}
              className="m-0 text-meta text-ink-soft"
            >
              {copyText.feedback === 'copied'
                ? t('gear.stage.channelsCopied')
                : t('gear.stage.copyChannelsFailed')}
            </p>
          )}
        </div>
        <StageChannelList rows={channelRows} note={consoleNote} onSelect={showOnStage} />
      </>
    );
  const isStageShown = tab === 'gear';

  return (
    <div
      data-gear-stage={isStageShown ? '' : undefined}
      className={
        isStageShown
          ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6 stage-landscape:grid stage-landscape:grid-cols-[minmax(0,1fr)_20rem]'
          : 'max-w-[960px]'
      }
    >
      <div
        hidden={!isStageShown}
        className="sticky top-(--below-page-header) z-10 h-[42svh] self-start lg:top-[calc(var(--below-page-header)+1rem)] lg:h-[calc(100svh-var(--below-page-header)-2.5rem)] stage-landscape:top-(--failure-notice-height,0px) stage-landscape:h-svh"
      >
        <ConcertStage
          bridge={bridge}
          load={load}
          scenery={selectStageScenery(items, focus, layers)}
          labels={listStageLabels(items, focus, layers.names)}
          layers={layers}
          back={props.back}
          onLayerToggle={toggleLayer}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-3 px-4 py-3 lg:px-0 lg:py-0 stage-landscape:pr-[calc(1rem+env(safe-area-inset-right))]">
        {selectedItem === null ? (
          <>
            <SectionTabs
              label={t('gear.stage.tabsLabel')}
              tabs={tabs}
              value={tab}
              onChange={setTab}
            />
            {isStageShown ? gearList : channelList}
          </>
        ) : (
          <StageItemCard
            item={selectedItem}
            cableMetres={
              selectedCable === null ? null : measureCableMetres(stageCables[selectedCable.object])
            }
            connectedItems={listConnectedItems(items, selectedItem.stageObject)}
            members={members}
            venueName={venueName}
            onSelect={select}
            onHoldingChange={(holding) => onChange({ id: selectedItem.id, ...holding })}
            onInstalledChange={(isInstalled) => onChange({ id: selectedItem.id, isInstalled })}
            onEdit={() => onOpenSheet(selectedItem)}
          />
        )}
      </div>
    </div>
  );
}
