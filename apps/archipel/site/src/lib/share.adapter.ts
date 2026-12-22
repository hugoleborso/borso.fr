/** @DependsOnExternal browser-share-sheet */

import type { ShareOutcome } from './game-labels.core';

interface ShareTarget {
  readonly title: string;
  readonly url: string;
}

interface SharingNavigator {
  readonly share?: (data: ShareTarget) => Promise<void>;
  readonly clipboard?: { readonly writeText: (text: string) => Promise<void> };
}

async function copyText(device: SharingNavigator, text: string): Promise<ShareOutcome> {
  // Stryker disable next-line ConditionalExpression: equivalent, without the guard the missing clipboard throws inside the try below and answers the same 'failed'.
  if (device.clipboard === undefined) return 'failed';
  try {
    await device.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

// @FollowsBlueprint adapter-external-service
export async function shareLink(
  target: ShareTarget,
  device: SharingNavigator = navigator,
): Promise<ShareOutcome> {
  // Stryker disable next-line ConditionalExpression: equivalent, without the guard the missing share function throws inside the try below, whose catch copies the link the same way.
  if (device.share === undefined) return await copyText(device, target.url);
  try {
    await device.share(target);
    return 'shared';
  } catch {
    return await copyText(device, target.url);
  }
}

export async function copyToClipboard(
  text: string,
  device: SharingNavigator = navigator,
): Promise<ShareOutcome> {
  return await copyText(device, text);
}
