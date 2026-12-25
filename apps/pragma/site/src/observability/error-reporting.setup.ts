import { onReadBatchFailed } from '../lib/api.client';
import { onStorageFailure } from '../lib/band/band.setup';
import {
  reportChangeStorageFailed,
  reportReadBatchFailed,
  startErrorReporting,
} from './error-reporting.adapter';
import { selectBrowserReportingSettings } from './error-reporting.core';
import { readErrorReportingInputs } from './error-reporting.environment';

startErrorReporting(selectBrowserReportingSettings(readErrorReportingInputs()));
onReadBatchFailed(reportReadBatchFailed);
onStorageFailure(reportChangeStorageFailed);
