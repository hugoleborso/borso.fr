import { z } from 'zod';

export interface ShapedColumn {
  readonly name: string;
  readonly type: string;
  readonly isNullable: boolean;
}

export interface ShapedTable {
  readonly name: string;
  readonly columns: readonly ShapedColumn[];
}

export interface MemoryShape {
  readonly tables: readonly ShapedTable[];
  readonly verbs: readonly string[];
  readonly stateKeys: readonly string[];
}

const TEXT_TYPE = 'text';

const acceptedSchema = z.looseObject({
  type: z.union([z.string(), z.array(z.string())]).optional(),
  enum: z.array(z.string()).optional(),
});
const alternativesSchema = z.array(acceptedSchema).optional();
const fieldSchema = acceptedSchema.extend({
  anyOf: alternativesSchema,
  additionalProperties: z.looseObject({ anyOf: alternativesSchema }).optional(),
  items: z
    .looseObject({
      properties: z.record(z.string(), acceptedSchema.extend({ anyOf: alternativesSchema })),
      required: z.array(z.string()),
    })
    .optional()
    .catch(undefined),
});
const operationsSchema = z.object({
  oneOf: z.array(
    z.object({
      properties: z.object({ op: z.looseObject({ const: z.string() }) }).catchall(fieldSchema),
      required: z.array(z.string()),
    }),
  ),
});

function describeColumn({ name, type, isNullable }: ShapedColumn): string {
  const details = [type === TEXT_TYPE ? '' : type, isNullable ? 'null' : ''].filter(Boolean);
  return details.length === 0 ? name : `${name} (${details.join(', ')})`;
}

function describeAccepted({ enum: values, type }: z.infer<typeof acceptedSchema>): string {
  return (values ?? [type ?? 'any JSON'].flat()).join(' | ');
}

function describeField(
  name: string,
  field: z.infer<typeof fieldSchema>,
  isRequired: boolean,
): string {
  const label = `${name}${isRequired ? '' : '?'}`;
  if (field.additionalProperties?.anyOf) {
    const values = field.additionalProperties.anyOf.map(describeAccepted).join(' | ');
    return `${label} (object, each value ${values})`;
  }
  if (field.items) {
    const { properties, required } = field.items;
    const fields = Object.entries(properties).map(([itemField, schema]) =>
      describeField(itemField, schema, required.includes(itemField)),
    );
    return `${label} (array, each with ${fields.join(', ')})`;
  }
  const accepted = (field.anyOf ?? [field]).map(describeAccepted).join(' | ');
  return accepted === 'string' ? label : `${label} (${accepted})`;
}

// @FollowsBlueprint core-serializer
export function renderMemoryShape(
  { tables, verbs, stateKeys }: MemoryShape,
  operationSchema: z.ZodType,
): string {
  const { oneOf } = operationsSchema.parse(z.toJSONSchema(operationSchema, { io: 'input' }));
  return [
    '## Tables (`sql`)',
    '',
    ...tables.map(({ name, columns }) => `- ${name} : ${columns.map(describeColumn).join(', ')}`),
    '',
    '## Opérations (`ecrire`)',
    '',
    ...oneOf.map(({ properties: { op, ...fields }, required }) => {
      const described = Object.entries(fields).map(([name, field]) =>
        describeField(name, field, required.includes(name)),
      );
      return `- ${op.const} : ${described.join(', ')}`;
    }),
    '',
    `## Verbes (\`relation.add\`) : ${verbs.join(', ')}`,
    '',
    `## Clés (\`etat\`) : ${stateKeys.join(', ')}`,
    '',
  ].join('\n');
}
