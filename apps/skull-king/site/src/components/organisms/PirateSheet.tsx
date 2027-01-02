import clsx from 'clsx';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SKIN_TONES } from '@domain/pirate-avatar.core';
import { PLAYER_NAME_MAX_LENGTH } from '@domain/player-mark.core';
import { SKIN_HEX } from '@site/lib/pirate-portrait.core';
import { type RosterPlayer, selectRename } from '@site/lib/roster.core';
import { Button } from '../atoms/Button';
import { Glyph } from '../atoms/Glyph';
import { PlayerMark } from '../atoms/PlayerMark';
import { SectionTabs } from '../atoms/SectionTabs';
import { Sheet } from '../atoms/Sheet';
import { SwatchPicker } from '../atoms/SwatchPicker';
import { TextInput } from '../atoms/TextInput';
import { MarkPicker } from '../molecules/MarkPicker';
import { PirateEditor } from '../molecules/PirateEditor';

type PirateTab = 'traits' | 'colors';

const PANEL_LOOKS = { shown: '', hidden: 'invisible' } as const;

export interface PirateSheetProps {
  readonly player: RosterPlayer;
  readonly notice: ReactNode;
  readonly onChange: (next: RosterPlayer, seen: RosterPlayer, onRefused: () => void) => void;
  readonly onRemove: (() => void) | null;
  readonly onClaim: (() => void) | null;
  readonly onClose: () => void;
}

interface DraftName {
  readonly typed: string;
  readonly seen: string;
}

// @FollowsBlueprint organism-presentational
export function PirateSheet({
  player: kept,
  notice,
  onChange,
  onRemove,
  onClaim,
  onClose,
}: PirateSheetProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<RosterPlayer | null>(null);
  const [tab, setTab] = useState<PirateTab>('traits');
  const [draftName, setDraftName] = useState<DraftName | null>(null);
  const player = draft ?? kept;

  const change = (next: RosterPlayer, seen = player) => {
    setDraft(next);
    onChange(next, seen, () => {
      setDraft(null);
    });
  };

  const commitName = () => {
    if (draftName === null) return;
    const name = selectRename(draftName.typed, draftName.seen);
    if (name === null) return;
    change({ ...player, name }, { ...player, name: draftName.seen });
    setDraftName(null);
  };

  return (
    <Sheet
      label={t('pirate.title')}
      closeLabel={t('common.close')}
      notice={notice}
      onClose={() => {
        commitName();
        onClose();
      }}
    >
      <div className="flex items-center gap-4">
        <PlayerMark avatar={player.avatar} color={player.color} size="hero" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="m-0 text-xs font-semibold tracking-widest text-muted uppercase">
            {t('pirate.title')}
          </h2>
          <label className="flex min-w-0">
            <span className="sr-only">{t('picker.name')}</span>
            <TextInput
              value={draftName?.typed ?? player.name}
              maxLength={PLAYER_NAME_MAX_LENGTH}
              onChange={(event) => {
                setDraftName({
                  typed: event.target.value,
                  seen: draftName?.seen ?? player.name,
                });
              }}
              onBlur={commitName}
              className="w-full font-display text-3xl font-normal"
            />
          </label>
        </div>
      </div>
      <SectionTabs
        label={t('pirate.title')}
        tabs={[
          { id: 'traits', label: t('pirate.tabs.traits') },
          { id: 'colors', label: t('pirate.tabs.colors') },
        ]}
        selectedId={tab}
        onSelect={setTab}
      />
      <div className="grid">
        <div
          role="tabpanel"
          aria-label={t('pirate.tabs.traits')}
          inert={tab !== 'traits'}
          className={clsx(
            'col-start-1 row-start-1',
            PANEL_LOOKS[tab === 'traits' ? 'shown' : 'hidden'],
          )}
        >
          <PirateEditor
            avatar={player.avatar}
            onChange={(avatar) => {
              change({ ...player, avatar });
            }}
          />
        </div>
        <div
          role="tabpanel"
          aria-label={t('pirate.tabs.colors')}
          inert={tab !== 'colors'}
          className={clsx(
            'col-start-1 row-start-1 flex flex-col gap-4',
            PANEL_LOOKS[tab === 'colors' ? 'shown' : 'hidden'],
          )}
        >
          <MarkPicker
            avatar={player.avatar}
            color={player.color}
            onColor={(color) => {
              change({ ...player, color });
            }}
          />
          <SwatchPicker
            label={t('pirate.parts.skin')}
            swatches={SKIN_TONES.map((tone, index) => ({
              value: tone,
              name: t('pirate.skinTone', { number: index + 1 }),
              fill: `#${SKIN_HEX[tone]}`,
            }))}
            selected={player.avatar.skin}
            onSelect={(skin) => {
              change({ ...player, avatar: { ...player.avatar, skin } });
            }}
          />
        </div>
      </div>
      <div className="flex gap-3">
        {onRemove === null ? null : (
          <Button
            variant="danger"
            aria-label={t('picker.remove', { name: player.name })}
            onClick={onRemove}
          >
            <Glyph name="trash" />
          </Button>
        )}
        {onClaim === null ? null : (
          <Button
            variant="raised"
            aria-label={t('account.claimSeat')}
            onClick={() => {
              onClaim();
              onClose();
            }}
          >
            <Glyph name="person" />
          </Button>
        )}
        <Button
          variant="primary"
          aria-label={t('common.done')}
          size="snugAction"
          className="flex-1"
          onClick={() => {
            commitName();
            onClose();
          }}
        >
          <Glyph name="check" className="size-6" strokeWidth={3} />
        </Button>
      </div>
    </Sheet>
  );
}
