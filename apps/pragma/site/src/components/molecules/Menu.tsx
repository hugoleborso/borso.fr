import type { JSX } from 'react';
import {
  Button as MenuButton,
  Menu as MenuList,
  MenuItem as MenuListItem,
  MenuTrigger,
  Popover,
  Text,
} from 'react-aria-components';
import { BrandLogo, type BrandName } from '../atoms/BrandLogo';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon, type IconName } from '../atoms/Icon';
import { OfflineGlyph } from '../atoms/OfflineGlyph';
import { useIsOnline } from '../../lib/online-status.hook';
import { isMenuEntryCutOff, readMenuEntryTarget } from './menu-entry.utils';

export interface MenuItem {
  readonly label: string;
  readonly icon: IconName;
  readonly brand?: BrandName;
  readonly tone: 'default' | 'danger';
  readonly isIconHidden?: boolean;
  readonly needsNetwork?: boolean;
  readonly onSelect: () => void;
}

export interface MenuLinkItem {
  readonly label: string;
  readonly icon: IconName;
  readonly brand?: BrandName;
  readonly tone: 'default';
  readonly isIconHidden?: boolean;
  readonly href: string;
  readonly opensInNewTab: boolean;
}

export interface MenuDimmedItem {
  readonly label: string;
  readonly icon: IconName;
  readonly brand?: BrandName;
  readonly tone: 'default';
  readonly isIconHidden?: boolean;
  readonly hint: string | null;
}

export type MenuEntry = MenuItem | MenuLinkItem | MenuDimmedItem;

export interface MenuTriggerLook {
  readonly icon: IconName;
  readonly text: string;
  readonly className: string;
  readonly textClassName: string;
}

export interface MenuProps {
  readonly label: string;
  readonly items: readonly MenuEntry[];
  readonly trigger?: MenuTriggerLook;
  readonly placement?: 'bottom end' | 'bottom start' | 'top end';
}

const MORE_TRIGGER: MenuTriggerLook = {
  icon: 'more',
  text: '',
  className:
    'inline-flex size-11 cursor-pointer items-center justify-center rounded-pill border-0 bg-transparent text-ink hover:bg-hover',
  textClassName: 'sr-only',
};

const ITEM_TONE_CLASS = {
  default: 'text-ink',
  danger: 'text-danger',
} as const satisfies Readonly<Record<MenuItem['tone'], string>>;

const DIMMED_CLASS = 'cursor-default text-ink-faint hover:bg-transparent';

const GAP_BELOW_THE_BUTTON_PX = 4;

interface MenuItemMarkProps {
  readonly item: MenuEntry;
  readonly isCutOff: boolean;
}

function MenuItemMark({ item, isCutOff }: MenuItemMarkProps): JSX.Element {
  if (isCutOff) return <OfflineGlyph />;
  if (item.brand !== undefined) return <BrandLogo brand={item.brand} />;
  return <Icon name={item.icon} className={item.isIconHidden ? 'invisible' : undefined} />;
}

// @FollowsBlueprint molecule-presentational
export function Menu({
  label,
  items,
  trigger = MORE_TRIGGER,
  placement = 'bottom end',
}: MenuProps): JSX.Element {
  const isOnline = useIsOnline();
  return (
    <MenuTrigger>
      <MenuButton
        aria-label={label}
        render={(buttonProps) => <button {...buttonProps} title={label} />}
        className={trigger.className}
      >
        <Icon name={trigger.icon} size="md" />
        <span className={trigger.textClassName}>{trigger.text}</span>
      </MenuButton>
      <Popover
        aria-label={label}
        placement={placement}
        offset={GAP_BELOW_THE_BUTTON_PX}
        className="before:pointer-events-none before:pinned before:inset-0 before:-z-10 before:bg-scrim"
      >
        <MenuList
          aria-label={label}
          // eslint-disable-next-line borso/no-vertical-scroll-container -- the entries, the one list of a popover the library caps to the room left on the screen
          className="m-0 max-h-[inherit] min-w-44 list-none overflow-y-auto overscroll-contain rounded-md bg-raised p-1 text-ink shadow-raised"
        >
          {items.map((item) => {
            const isCutOff = isMenuEntryCutOff(item, isOnline);
            return (
              <MenuListItem
                key={item.label}
                textValue={item.label}
                {...readMenuEntryTarget(item, isOnline)}
                className={composeClassName(
                  'flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent px-3 text-left text-meta hover:bg-hover',
                  ITEM_TONE_CLASS[item.tone],
                  ('hint' in item || isCutOff) && DIMMED_CLASS,
                )}
              >
                <MenuItemMark item={item} isCutOff={isCutOff} />
                {'hint' in item && item.hint !== null ? (
                  <span className="flex min-w-0 flex-col py-1 leading-tight">
                    <Text slot="label">{item.label}</Text>
                    <Text slot="description" className="text-label font-normal">
                      {item.hint}
                    </Text>
                  </span>
                ) : (
                  item.label
                )}
              </MenuListItem>
            );
          })}
        </MenuList>
      </Popover>
    </MenuTrigger>
  );
}
