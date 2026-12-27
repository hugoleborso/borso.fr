import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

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

export const EACH = '0';
export const KEPT_ROUTES_FILE = join(import.meta.dirname, 'kept-routes.snapshot.txt');

const keptFields = z.array(z.object({ path: z.array(z.string()), isChosen: z.boolean() }));
const keptRoute = z.object({
  method: z.string(),
  path: z.string(),
  fields: keptFields,
  numbers: keptFields,
});

export function writeRoutesAsText(routes: readonly KeptRoute[]): string {
  return routes.map((route) => `${JSON.stringify(route)}\n`).join('');
}

export function readKeptRoutes(): readonly KeptRoute[] {
  const lines = readFileSync(KEPT_ROUTES_FILE, 'utf8').trimEnd().split('\n');
  return lines.map((line) => keptRoute.parse(JSON.parse(line)));
}

// @FollowsBlueprint test-fixtures-object-mother
export function buildBody(path: readonly string[], value: string): object {
  const [name = '', ...inner] = path;
  const held = inner.length === 0 ? value : buildBody(inner, value);
  return name === EACH ? [held] : { [name]: held };
}
