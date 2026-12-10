const ISSUER_VARIABLE = 'OAUTH_ISSUER';

export class MissingOAuthConfiguration extends Error {
  constructor(variableName: string) {
    super(`${variableName} is not set`);
    this.name = 'MissingOAuthConfiguration';
  }
}

// @FollowsBlueprint environment-reader
export function readOAuthIssuer(): string {
  const issuer = process.env[ISSUER_VARIABLE];
  if (issuer === undefined || issuer === '') throw new MissingOAuthConfiguration(ISSUER_VARIABLE);
  return issuer;
}
