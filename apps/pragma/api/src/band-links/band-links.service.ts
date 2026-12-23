import {
  didDeleteBandLink,
  findBandLinkWithin,
  insertBandLinkOnceWithin,
  listBandLinksOldestFirst,
  runInOneBandLinkTransaction,
} from './band-links.repository';
import type { BandLink, BandLinkCreateInput } from './band-links.schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export async function listBandLinks(): Promise<BandLink[]> {
  const bandLinks = await listBandLinksOldestFirst();
  addWideEventFields({ 'band_link.listed': bandLinks.length });
  return bandLinks;
}

// @FollowsBlueprint service-orchestration
export async function addBandLink(input: BandLinkCreateInput, now: Date): Promise<BandLink> {
  addWideEventFields({ 'band_link.id': input.id });
  return await runInOneBandLinkTransaction(async (executor) => {
    await insertBandLinkOnceWithin(executor, { ...input, createdAt: now });
    const bandLink = await findBandLinkWithin(executor, input.id);
    if (bandLink === null) {
      throw new Error('the written band link is not visible to its own transaction');
    }
    return bandLink;
  });
}

export async function didRemoveBandLink(id: string): Promise<boolean> {
  addWideEventFields({ 'band_link.id': id });
  return await didDeleteBandLink(id);
}
