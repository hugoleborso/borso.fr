import type { BoardComponent, ComponentCells } from '@domain/board.types';

const PHONE_COLUMNS = 2;
const WIDE_COLUMNS = 4;
const WIDEST_COMPONENT = 2;
const CELLS_OF_A_SQUARE: ComponentCells = 4;

type PlacedComponent = Pick<BoardComponent, 'id' | 'cells'>;
export type MoveStep = -1 | 1;

export function selectColumnCount(isWide: boolean): number {
  return isWide ? WIDE_COLUMNS : PHONE_COLUMNS;
}

function selectWidth(cells: ComponentCells): number {
  return Math.min(cells, WIDEST_COMPONENT);
}

function listCoveredOnTopRow(place: number, cells: ComponentCells): readonly number[] {
  return Array.from({ length: selectWidth(cells) }, (_, right) => place + right);
}

function findPlace(id: string, components: readonly PlacedComponent[], columns: number): number {
  const isLarge = ({ cells }: PlacedComponent) => cells === CELLS_OF_A_SQUARE;
  const placed =
    columns === WIDE_COLUMNS
      ? [...components.filter(isLarge), ...components.filter((one) => !isLarge(one))]
      : components;
  const taken = new Set<number>();
  const placeById = new Map<string, number>();
  for (const { id: placedId, cells } of placed) {
    let place = 0;
    while (
      (place % columns) + selectWidth(cells) > columns ||
      listCoveredOnTopRow(place, cells).some((covered) => taken.has(covered))
    ) {
      place += 1;
    }
    for (const covered of listCoveredOnTopRow(place, cells)) taken.add(covered);
    placeById.set(placedId, place);
  }
  return placeById.get(id) ?? 0;
}

// @FollowsBlueprint core-decision
export function findMove(
  components: readonly BoardComponent[],
  id: string,
  step: MoveStep,
  columns: number,
): readonly BoardComponent[] | null {
  const start = components.findIndex((component) => component.id === id);
  const moved = components.filter((component) => component.id === id);
  const others = components.filter((component) => component.id !== id);
  const from = findPlace(id, components, columns);
  for (let target = start + step; target >= 0 && target <= others.length; target += step) {
    const order = [...others.slice(0, target), ...moved, ...others.slice(target)];
    if (Math.sign(findPlace(id, order, columns) - from) === step) return order;
  }
  return null;
}
