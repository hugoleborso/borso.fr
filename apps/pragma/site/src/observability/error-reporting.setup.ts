import { onReadBatchFailed, outbox } from '../lib/api.client';
import {
  reportKeptChangeAtRisk,
  reportReadBatchFailed,
  startErrorReporting,
} from './error-reporting.adapter';
import { selectBrowserReportingSettings } from './error-reporting.core';
import { readErrorReportingInputs } from './error-reporting.environment';

startErrorReporting(selectBrowserReportingSettings(readErrorReportingInputs()));
onReadBatchFailed(reportReadBatchFailed);
outbox.onAlert(reportKeptChangeAtRisk);
