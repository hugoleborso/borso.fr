function readOptionalVariable(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === '' ? undefined : value;
}

// @FollowsBlueprint environment-reader
export function readGoogleClientId(): string | undefined {
  return readOptionalVariable('GOOGLE_CLIENT_ID');
}

export function readOrganiserBootstrapEmails(): string | undefined {
  return readOptionalVariable('ORGANISER_BOOTSTRAP_EMAILS');
}

export function readAllowedOrigin(): string | undefined {
  return readOptionalVariable('ALLOWED_ORIGIN');
}

export function readAccountEmailAddress(): string | undefined {
  return readOptionalVariable('ACCOUNT_EMAIL_ADDRESS');
}

export function isTestSignInEnabled(): boolean {
  return process.env.ALLOW_TEST_SEED === '1';
}

export function isCookieSecure(): boolean {
  return process.env.STAGE !== 'dev';
}
