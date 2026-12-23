// @FollowsBlueprint environment-reader
export function readSiteOrigin(): string | null {
  const siteOrigin = process.env.OAUTH_CONSENT_ORIGIN;
  return siteOrigin === undefined || siteOrigin === '' ? null : siteOrigin;
}
