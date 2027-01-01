export interface ListedInputSchema {
  readonly type: 'object';
  readonly [field: string]: unknown;
}

const SCHEMA_DIALECT_FIELD = '$schema';
const CLOSED_OBJECT_FIELD = 'additionalProperties';
const PATTERN_FIELD = 'pattern';
const FORMAT_FIELD = 'format';
const KEY_SCHEMA_FIELD = 'propertyNames';
const TYPE_FIELD = 'type';
const ORDER_REASONS_FIELD = 'inAnyOrder';
const SAFE_INTEGER_BOUNDS: ReadonlyMap<string, number> = new Map([
  ['minimum', Number.MIN_SAFE_INTEGER],
  ['maximum', Number.MAX_SAFE_INTEGER],
]);

interface SchemaTraits {
  readonly hasFormat: boolean;
  readonly isObjectSchema: boolean;
}

function isSchemaOfAnyText(value: unknown): boolean {
  return JSON.stringify(value) === '{"type":"string"}';
}

function isSchemaOfAnything(value: unknown): boolean {
  return JSON.stringify(value) === '{}';
}

function isNoiseField(field: string, value: unknown, traits: SchemaTraits): boolean {
  if (field === SCHEMA_DIALECT_FIELD || field === ORDER_REASONS_FIELD) return true;
  if (field === CLOSED_OBJECT_FIELD) {
    return value === false || (traits.isObjectSchema && isSchemaOfAnything(value));
  }
  if (field === KEY_SCHEMA_FIELD) return traits.isObjectSchema && isSchemaOfAnyText(value);
  if (field === PATTERN_FIELD) return traits.hasFormat;
  return SAFE_INTEGER_BOUNDS.get(field) === value;
}

function compactObject(value: object): Record<string, unknown> {
  const fields = Object.entries(value);
  const traits = {
    hasFormat: fields.some(
      ([field, nested]) => field === FORMAT_FIELD && typeof nested === 'string',
    ),
    isObjectSchema: fields.some(([field, nested]) => field === TYPE_FIELD && nested === 'object'),
  };
  const kept: Record<string, unknown> = {};
  for (const [field, nested] of fields) {
    if (!isNoiseField(field, nested, traits)) kept[field] = dropNoiseFields(nested);
  }
  return kept;
}

function dropNoiseFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropNoiseFields);
  if (typeof value !== 'object' || value === null) return value;
  return compactObject(value);
}

// @FollowsBlueprint core-projection
export function compactInputSchema(schema: object): ListedInputSchema {
  return { ...compactObject(schema), type: 'object' };
}
