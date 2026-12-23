import { isKeptWrite } from '@domain/kept-write.core';
import { vi } from 'vitest';
import { z } from 'zod';

const jsonSchemaByHandler = vi.hoisted(() => new WeakMap<object, unknown>());

vi.mock('@hono/zod-validator', () => ({
  zValidator: (target: string, schema: unknown) => {
    const handler = Object.assign(
      async (_context: unknown, next: () => Promise<void>): Promise<void> => await next(),
      { target },
    );
    if (target === 'json') jsonSchemaByHandler.set(handler, schema);
    return handler;
  },
}));

export interface KeptField {
  readonly path: readonly string[];
  readonly isChosen: boolean;
}

export interface KeptRoute {
  readonly method: string;
  readonly path: string;
  readonly fields: readonly KeptField[];
  readonly numbers: readonly KeptField[];
}

interface FieldSchema {
  readonly type?: string;
  readonly format?: string;
  readonly enum?: readonly unknown[];
  readonly const?: unknown;
  readonly properties?: Readonly<Record<string, FieldSchema>>;
  readonly items?: FieldSchema;
  readonly additionalProperties?: FieldSchema | boolean;
  readonly anyOf?: readonly FieldSchema[];
  readonly oneOf?: readonly FieldSchema[];
}

const EACH = '0';
const ANY_NAME = 'any';

function listFields(
  schema: FieldSchema,
  types: readonly string[],
  path: readonly string[] = [],
): readonly KeptField[] {
  const { properties = {}, items, additionalProperties } = schema;
  const isAsked = types.includes(String(schema.type));
  const isChosen =
    schema.enum !== undefined || schema.const !== undefined || schema.format === 'uuid';
  return [
    ...(isAsked ? [{ path, isChosen }] : []),
    ...Object.entries(properties).flatMap(([name, field]) =>
      listFields(field, types, [...path, name]),
    ),
    ...(items === undefined ? [] : listFields(items, types, [...path, EACH])),
    ...(typeof additionalProperties === 'object'
      ? listFields(additionalProperties, types, [...path, ANY_NAME])
      : []),
    ...[...(schema.anyOf ?? []), ...(schema.oneOf ?? [])].flatMap((choice) =>
      listFields(choice, types, path),
    ),
  ];
}

export async function listKeptRoutes(): Promise<readonly KeptRoute[]> {
  const { createApp } = await import('@api/app');
  return createApp().routes.flatMap(({ method, path, handler }) => {
    const schema = jsonSchemaByHandler.get(handler);
    if (!(schema instanceof z.ZodType) || !isKeptWrite(method, path)) return [];
    const described: FieldSchema = JSON.parse(
      JSON.stringify(z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' })),
    );
    const numbers = listFields(described, ['number', 'integer']);
    return [{ method, path, fields: listFields(described, ['string']), numbers }];
  });
}

// @FollowsBlueprint test-fixtures-object-mother
export function buildBody(path: readonly string[], value: string): object {
  const [name = '', ...inner] = path;
  const held = inner.length === 0 ? value : buildBody(inner, value);
  return name === EACH ? [held] : { [name]: held };
}
