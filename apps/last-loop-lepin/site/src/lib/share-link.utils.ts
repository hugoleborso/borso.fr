export interface ShareLinkTarget {
  readonly share?: (data: ShareData) => Promise<void>;
  readonly clipboard?: { readonly writeText: (text: string) => Promise<void> };
}

export interface SharedLink {
  readonly title: string;
  readonly url: string;
}

export type ShareLinkOutcome = 'shared' | 'dismissed' | 'copied' | 'failed';

// @FollowsBlueprint injected-browser-api
export async function shareLink(
  target: ShareLinkTarget,
  link: SharedLink,
): Promise<ShareLinkOutcome> {
  const { share, clipboard } = target;
  if (share !== undefined) {
    return share.call(target, { title: link.title, url: link.url }).then(
      () => 'shared' as const,
      () => 'dismissed' as const,
    );
  }
  if (clipboard === undefined) return 'failed';
  return clipboard.writeText(link.url).then(
    () => 'copied' as const,
    () => 'failed' as const,
  );
}
