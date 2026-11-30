// @FollowsBlueprint utils-pure-module
export const QUOTED_STATEMENT_MAX_LENGTH = 300;

export function quoteStatement(statement: string): string {
  const oneLine = statement.replace(/\s+/gu, ' ').trim();
  return oneLine.length > QUOTED_STATEMENT_MAX_LENGTH
    ? `${oneLine.slice(0, QUOTED_STATEMENT_MAX_LENGTH)}…`
    : oneLine;
}

export function nameFailedStatement(
  error: unknown,
  migrationName: string,
  statement: string,
): unknown {
  if (!(error instanceof Error)) return error;
  const message = `${migrationName}: ${error.message} [statement: ${quoteStatement(statement)}]`;
  const code: unknown = Reflect.get(error, 'code');
  return Object.assign(new Error(message, { cause: error }), { code });
}
