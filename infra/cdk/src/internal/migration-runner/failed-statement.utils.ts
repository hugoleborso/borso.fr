// @FollowsBlueprint utils-pure-module
export const QUOTED_STATEMENT_MAX_LENGTH = 300;

export function nameFailedStatement(error: unknown, migration: string, statement: string): unknown {
  if (!(error instanceof Error)) return error;
  const quoted = statement.replace(/\s+/gu, ' ').trim().slice(0, QUOTED_STATEMENT_MAX_LENGTH);
  const message = `${migration}: ${error.message} [statement: ${quoted}]`;
  const code: unknown = Reflect.get(error, 'code');
  return attachMigration(Object.assign(new Error(message, { cause: error }), { code }), migration);
}

export function attachMigration(error: unknown, migration: string): unknown {
  return error instanceof Error ? Object.assign(error, { migration }) : error;
}

export function readFailedMigration(error: unknown): string | undefined {
  const migration: unknown = error instanceof Error ? Reflect.get(error, 'migration') : undefined;
  return typeof migration === 'string' ? migration : undefined;
}
