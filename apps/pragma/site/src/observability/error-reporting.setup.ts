import { onReadBatchFailed } from '../lib/api.client';
import { onBandAlert, onStorageFailure } from '../lib/band/band.setup';
import {
  reportBandAlert,
  reportChangeStorageFailed,
  reportReadBatchFailed,
  startErrorReporting,
} from './error-reporting.adapter';
import { selectBrowserReportingSettings } from './error-reporting.core';
import { readErrorReportingInputs } from './error-reporting.environment';

startErrorReporting(selectBrowserReportingSettings(readErrorReportingInputs()));
onReadBatchFailed(reportReadBatchFailed);
onStorageFailure(reportChangeStorageFailed);
onBandAlert(reportBandAlert);
