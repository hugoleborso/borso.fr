import { GEAR_ITEM_DETAIL_MAX_LENGTH, GEAR_ITEM_LABEL_MAX_LENGTH } from '@domain/input-limits.core';
import { STAGE_OBJECTS } from '@domain/stage-plot.core';
import { DEFAULT_GEAR_STATUS, GEAR_STATUSES } from '@domain/gear-status.core';
import { boolean, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { seenValuesSchema } from '@borso/shared/persistence/database/seen-change';

import { referenceSchema } from '../mcp/tool-input.schema';

// @FollowsBlueprint schema-table-and-input
export const gearItemTable = pgTable('gear_item', {
  id: uuid('id').primaryKey(),
  sessionId: uuid('session_id').notNull(),
  label: text('label').notNull(),
  status: text('status').notNull(),
  memberId: uuid('member_id'),
  position: integer('position').notNull(),
  isInstalled: boolean('is_installed'),
  stageObject: text('stage_object'),
  model: text('model'),
  placement: text('placement'),
  note: text('note'),
});

const gearItemDetailSchema = z.string().trim().min(1).max(GEAR_ITEM_DETAIL_MAX_LENGTH).nullable();

const gearItemFieldShape = {
  label: z.string().trim().min(1).max(GEAR_ITEM_LABEL_MAX_LENGTH),
  status: z.enum(GEAR_STATUSES),
  memberId: z.guid().nullable(),
  isInstalled: z.boolean(),
  stageObject: z.enum(STAGE_OBJECTS).nullable(),
  model: gearItemDetailSchema,
  placement: gearItemDetailSchema,
  note: gearItemDetailSchema,
};

export const gearItemCreateSchema = z
  .object({
    id: z.guid(),
    ...gearItemFieldShape,
    status: gearItemFieldShape.status.default(DEFAULT_GEAR_STATUS),
    memberId: gearItemFieldShape.memberId.default(null),
    isInstalled: gearItemFieldShape.isInstalled.default(false),
    stageObject: gearItemFieldShape.stageObject.default(null),
    model: gearItemDetailSchema.default(null),
    placement: gearItemDetailSchema.default(null),
    note: gearItemDetailSchema.default(null),
  })
  .strict();

export const gearItemUpdateSchema = z
  .object({ ...gearItemFieldShape, seen: seenValuesSchema })
  .strict()
  .partial();

export const gearItemCopySchema = z
  .object({
    fromSessionId: z.guid(),
    copies: z.array(z.object({ itemId: z.guid(), id: z.guid() })).optional(),
  })
  .strict();

export const gearSessionParamSchema = z.object({ sessionId: z.guid() });

export const gearItemParamSchema = z.object({ sessionId: z.guid(), id: z.guid() });

export const gearItemSeenToolInputSchema = z.object({
  label: gearItemFieldShape.label.optional(),
  holder: referenceSchema.nullable().optional(),
  installed: z.boolean().optional(),
});
export const gearItemSaveToolInputSchema = gearItemSeenToolInputSchema.extend({
  session: referenceSchema,
  item: referenceSchema.optional(),
  seen: seenValuesSchema.optional(),
});

export const gearItemToolCreateSchema = z.object({ label: gearItemFieldShape.label });

export type GearItemCreateInput = z.infer<typeof gearItemCreateSchema>;

export type GearItemCopyInput = z.infer<typeof gearItemCopySchema>;

export type GearItemUpdateInput = z.infer<typeof gearItemUpdateSchema>;
