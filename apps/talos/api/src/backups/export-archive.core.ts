import { z } from 'zod';
import { parseJsonOrNull } from '../helpers/json/json.core';

export interface ExportPageSummary {
  readonly exportedAt: string;
  readonly rowCount: number;
  readonly next: string | null;
}

export interface ExportManifest {
  readonly exportedAt: string;
  readonly pageKeys: readonly string[];
  readonly rowCount: number;
}

const EXPORT_OBJECT_PREFIX = 'exports/';
const ISO_SECOND_LENGTH = 'YYYY-MM-DDTHH:mm:ss'.length;
const PAGE_NUMBER_DIGITS = 4;
const MAXIMUM_REASON_LENGTH = 200;
const CURSOR_PARAMETER = 'after';

const exportPageSchema = z.object({
  exportedAt: z.string().min(1),
  tables: z.record(z.string(), z.array(z.unknown())),
  next: z.string().nullable(),
});

export function exportFolder(startedAt: Date): string {
  const second = startedAt.toISOString().slice(0, ISO_SECOND_LENGTH).replaceAll(':', '');
  return `${EXPORT_OBJECT_PREFIX}${second}Z/`;
}

export function exportPageKey(folder: string, pageNumber: number): string {
  return `${folder}page-${String(pageNumber).padStart(PAGE_NUMBER_DIGITS, '0')}.json`;
}

export function exportManifestKey(folder: string): string {
  return `${folder}manifest.json`;
}

export function buildExportPageUrl(exportUrl: string, cursor: string | null): string {
  return cursor === null
    ? exportUrl
    : `${exportUrl}?${new URLSearchParams([[CURSOR_PARAMETER, cursor]]).toString()}`;
}

export function buildExportRequestHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    'Accept-Encoding': 'gzip',
  };
}

export function describeRefusedPage(pageNumber: number, status: number, body: string): string {
  return `export page ${String(pageNumber)} answered ${String(status)}: ${body.slice(0, MAXIMUM_REASON_LENGTH)}`;
}

// @FollowsBlueprint core-parse-untrusted
export function summariseExportPage(raw: string): ExportPageSummary | null {
  const page = exportPageSchema.safeParse(parseJsonOrNull(raw));
  if (!page.success) return null;
  return {
    exportedAt: page.data.exportedAt,
    rowCount: Object.values(page.data.tables).reduce((total, rows) => total + rows.length, 0),
    next: page.data.next,
  };
}
