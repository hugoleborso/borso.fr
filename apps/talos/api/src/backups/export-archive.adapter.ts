import { readSecureParameter } from '../helpers/secrets/parameter-store.client';
import { putJsonObject } from '../helpers/storage/object-store.client';
import {
  buildExportPageUrl,
  buildExportRequestHeaders,
  describeRefusedPage,
  exportFolder,
  type ExportManifest,
  exportManifestKey,
  exportPageKey,
  type ExportPageSummary,
  summariseExportPage,
} from './export-archive.core';
import {
  addWideEventFields,
  measureOutboundCall,
} from '../helpers/observability/wide-event.adapter';

export type ExportFetcher = (url: string, init: RequestInit) => Promise<Response>;

export interface ArchiveExportDependencies {
  readonly fetcher?: ExportFetcher;
  readonly readParameter?: (name: string) => Promise<string | undefined>;
  readonly storeObject?: (bucket: string, key: string, body: string) => Promise<void>;
  readonly environment?: Readonly<Record<string, string | undefined>>;
  readonly now?: Date;
  readonly remainingMilliseconds: number;
}

export interface ArchivedExport {
  readonly manifestKey: string;
  readonly pageCount: number;
  readonly rowCount: number;
}

export class ExportArchiveError extends Error {
  override readonly name = 'ExportArchiveError';
}

const REPORTING_RESERVE_MILLISECONDS = 5_000;

const CONFIGURATION_VARIABLES = ['EXPORT_BUCKET', 'EXPORT_URL', 'AGENT_TOKEN_PARAMETER'] as const;
type ConfigurationVariable = (typeof CONFIGURATION_VARIABLES)[number];

function readConfiguration(
  environment: Readonly<Record<string, string | undefined>>,
): Record<ConfigurationVariable, string> {
  const configuration = Object.fromEntries(
    CONFIGURATION_VARIABLES.map((name) => [name, environment[name] ?? '']),
  );
  const missing = CONFIGURATION_VARIABLES.filter((name) => configuration[name] === '');
  if (missing.length > 0) throw new ExportArchiveError(`missing ${missing.join(', ')}`);
  return {
    EXPORT_BUCKET: String(configuration.EXPORT_BUCKET),
    EXPORT_URL: String(configuration.EXPORT_URL),
    AGENT_TOKEN_PARAMETER: String(configuration.AGENT_TOKEN_PARAMETER),
  };
}

interface FetchedPage extends ExportPageSummary {
  readonly body: string;
}

async function fetchPage(
  fetcher: ExportFetcher,
  url: string,
  request: RequestInit,
  pageNumber: number,
): Promise<FetchedPage> {
  const { response, body } = await measureOutboundCall('talos_api', async () => {
    const answered = await fetcher(url, request);
    return { response: answered, body: await answered.text() };
  });
  addWideEventFields({ 'talos_api.status_code': response.status });
  if (!response.ok) {
    throw new ExportArchiveError(describeRefusedPage(pageNumber, response.status, body));
  }
  const summary = summariseExportPage(body);
  if (summary === null) {
    throw new ExportArchiveError(
      `export page ${String(pageNumber)} is not { exportedAt, tables, next }`,
    );
  }
  return { ...summary, body };
}

// @FollowsBlueprint adapter-external-service
export async function archiveExport(
  dependencies: ArchiveExportDependencies,
): Promise<ArchivedExport> {
  const configuration = readConfiguration(dependencies.environment ?? process.env);
  const readParameter = dependencies.readParameter ?? readSecureParameter;
  const token = await readParameter(configuration.AGENT_TOKEN_PARAMETER);
  if (token === undefined) {
    throw new ExportArchiveError(`${configuration.AGENT_TOKEN_PARAMETER} could not be read`);
  }
  const fetcher = dependencies.fetcher ?? fetch;
  const storeObject = dependencies.storeObject ?? putJsonObject;
  const startedAt = dependencies.now ?? new Date();
  const folder = exportFolder(startedAt);
  const request: RequestInit = {
    method: 'GET',
    headers: buildExportRequestHeaders(token),
    signal: AbortSignal.timeout(
      Math.max(0, dependencies.remainingMilliseconds - REPORTING_RESERVE_MILLISECONDS),
    ),
  };
  const pageKeys: string[] = [];
  let rowCount = 0;
  let cursor: string | null = null;
  do {
    const pageNumber: number = pageKeys.length + 1;
    const url = buildExportPageUrl(configuration.EXPORT_URL, cursor);
    const page: FetchedPage = await fetchPage(fetcher, url, request, pageNumber);
    const pageKey = exportPageKey(folder, pageNumber);
    await storeObject(configuration.EXPORT_BUCKET, pageKey, page.body);
    pageKeys.push(pageKey);
    rowCount += page.rowCount;
    cursor = page.next;
  } while (cursor !== null);
  const manifest: ExportManifest = { exportedAt: startedAt.toISOString(), pageKeys, rowCount };
  const manifestKey = exportManifestKey(folder);
  await storeObject(configuration.EXPORT_BUCKET, manifestKey, JSON.stringify(manifest));
  addWideEventFields({
    'export.object_key': manifestKey,
    'export.pages': pageKeys.length,
    'export.rows': rowCount,
  });
  return { manifestKey, pageCount: pageKeys.length, rowCount };
}
