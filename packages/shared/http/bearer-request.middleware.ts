import type { Context } from 'hono';
import { readBearerToken } from './bearer-token.core';

export function buildBearerRequirement<Code>(
  Refusal: new (code: Code) => Error,
  code: NoInfer<Code>,
): (context: Context) => string {
  return (context) => {
    const token = readBearerToken(context.req.header('authorization'));
    if (token === null) throw new Refusal(code);
    return token;
  };
}
