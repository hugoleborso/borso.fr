import type { BoardContent } from '@domain/board.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { z } from 'zod';

export const EMPTY_BOARD_FORM: Pick<BoardContent, 'name'> = { name: '' };

// @FollowsBlueprint core-form-schema
const boardNameSchema = z
  .string()
  .trim()
  .min(INPUT_BOUNDS.boardNameLength.minimum)
  .max(INPUT_BOUNDS.boardNameLength.maximum);

export function readNewBoard(typed: string) {
  const name = boardNameSchema.safeParse(typed).data;
  return name === undefined ? null : { name, components: [] };
}
