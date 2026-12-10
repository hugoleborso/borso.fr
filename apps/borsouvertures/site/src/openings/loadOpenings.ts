import bundledOpeningsJson from './openings.json';
import { fetchOpeningsDocument } from './openings-source.adapter';
import { parseOpenings } from './parseOpenings.utils';
import type { Opening } from './types';

const OPENINGS_URL = '/openings.json';

type LoadOpeningsResult = { ok: true; openings: Opening[] } | { ok: false; error: Error };

function parseDownload(body: unknown): Opening[] {
  if (body === null) return [];
  try {
    return parseOpenings(body);
  } catch (malformedError) {
    console.warn('Network openings.json is malformed; trying bundled fallback', malformedError);
    return [];
  }
}

export async function loadOpenings(): Promise<LoadOpeningsResult> {
  const downloaded = parseDownload(await fetchOpeningsDocument(OPENINGS_URL));
  if (downloaded.length > 0) return { ok: true, openings: downloaded };
  try {
    const fallback = parseOpenings(bundledOpeningsJson);
    if (fallback.length === 0) {
      return { ok: false, error: new Error('bundled openings.json is empty') };
    }
    return { ok: true, openings: fallback };
  } catch (bundledError) {
    const error = bundledError instanceof Error ? bundledError : new Error(String(bundledError));
    return { ok: false, error };
  }
}
