import { selectReportingProject } from '../error-reporting.core';
import type { ReportingSite } from './error-reporting.adapter';

export function startErrorReporting(site: Omit<ReportingSite, 'apiBase'>): void {
  if (selectReportingProject(site.dsn, site.stage) === undefined) return;
  void import('./error-reporting.adapter').then((reporting) => {
    reporting.startErrorReporting({ ...site, apiBase: null });
  });
}
