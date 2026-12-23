const GOOGLE_IDENTITY_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

// @FollowsBlueprint core-decision
export function composeGoogleScriptUrl(language: string | undefined): string {
  if (language === undefined) return GOOGLE_IDENTITY_SCRIPT_URL;
  return `${GOOGLE_IDENTITY_SCRIPT_URL}?hl=${encodeURIComponent(language)}`;
}

export function canReuseLoadedScript(askedUrl: string, loadedUrl: string | null): boolean {
  if (loadedUrl === null) return true;
  return askedUrl === GOOGLE_IDENTITY_SCRIPT_URL || askedUrl === loadedUrl;
}
