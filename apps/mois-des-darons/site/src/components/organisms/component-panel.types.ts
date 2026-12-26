import type { BoardComponent } from '@domain/board.types';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import type { ComponentKind, SettingsPatch } from './component-wishes.core';

// @FollowsBlueprint domain-types-module
export interface ComponentPanelProps<Component extends BoardComponent = BoardComponent> {
  readonly component: Component;
  readonly data: BoardData;
  readonly room: number;
  readonly onChange: (patch: SettingsPatch) => void;
  readonly onChangeKind: (kind: ComponentKind) => void;
}
