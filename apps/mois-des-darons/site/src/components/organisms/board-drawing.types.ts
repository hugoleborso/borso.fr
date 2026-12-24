import type { BoardComponent } from '@domain/board.types';
import type { ReactNode } from 'react';
import type { BoardData } from '../../lib/board-data/board-facts.core';

export type ComponentKind = BoardComponent['kind'];

export interface DrawingProps<Kind extends ComponentKind> {
  readonly component: BoardComponent & { readonly kind: Kind };
  readonly data: BoardData;
  readonly position: number;
}

// @FollowsBlueprint component-lookup-table
export type DrawingByKind = {
  readonly [Kind in ComponentKind]: (props: DrawingProps<Kind>) => ReactNode;
};
