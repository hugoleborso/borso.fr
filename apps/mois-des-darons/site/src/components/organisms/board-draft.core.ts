import { countCells } from '@domain/board-layout.core';
import type { BoardComponent, BoardContent } from '@domain/board.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { findMove, type MoveStep } from './board-moves.core';
import {
  applySettings,
  type ComponentKind,
  type ComponentWishes,
  composeFirstWishes,
  readWishes,
  settleComponent,
  type SettingsPatch,
} from './component-wishes.core';

export interface BoardDraft {
  readonly content: BoardContent;
  readonly wishesById: ReadonlyMap<string, ComponentWishes>;
}

export type DraftEvent =
  | { readonly type: 'rename'; readonly name: string }
  | { readonly type: 'add'; readonly id: string; readonly kind: ComponentKind }
  | { readonly type: 'change-kind'; readonly id: string; readonly kind: ComponentKind }
  | { readonly type: 'change'; readonly id: string; readonly patch: SettingsPatch }
  | {
      readonly type: 'move';
      readonly id: string;
      readonly step: MoveStep;
      readonly columns: number;
    }
  | { readonly type: 'remove'; readonly id: string };

export function openDraft(content: BoardContent): BoardDraft {
  return { content, wishesById: new Map() };
}

function writeComponents(draft: BoardDraft, components: readonly BoardComponent[]): BoardDraft {
  return { ...draft, content: { ...draft.content, components } };
}

function settleWishes(
  draft: BoardDraft,
  id: string,
  wish: (wishes: ComponentWishes, component: BoardComponent) => ComponentWishes,
): BoardDraft {
  const wishesById = new Map(draft.wishesById);
  const components = draft.content.components.map((component) => {
    if (component.id !== id) return component;
    const wishes = wish(draft.wishesById.get(id) ?? readWishes(component), component);
    wishesById.set(id, wishes);
    return settleComponent(id, wishes);
  });
  return { ...writeComponents(draft, components), wishesById };
}

// @FollowsBlueprint core-client-state-machine
export function changeDraft(draft: BoardDraft, event: DraftEvent): BoardDraft {
  const { components } = draft.content;
  switch (event.type) {
    case 'rename':
      return { ...draft, content: { ...draft.content, name: event.name } };
    case 'add': {
      const added = settleComponent(event.id, composeFirstWishes(event.kind));
      return writeComponents(draft, [...components, added]);
    }
    case 'change-kind':
      return settleWishes(draft, event.id, (wishes) => ({ ...wishes, kind: event.kind }));
    case 'change':
      return settleWishes(draft, event.id, (wishes, component) =>
        applySettings(wishes, component, event.patch),
      );
    case 'move': {
      const { id, step, columns } = event;
      return writeComponents(draft, findMove(components, id, step, columns) ?? components);
    }
    case 'remove':
      return writeComponents(
        draft,
        components.filter(({ id }) => id !== event.id),
      );
  }
}

export function countFreeCells({ components }: BoardContent): number {
  return INPUT_BOUNDS.boardCells.maximum - countCells(components);
}

export function listFreeCellIds(content: BoardContent): readonly string[] {
  return Array.from({ length: countFreeCells(content) }, (_, position) => `free-${position}`);
}
