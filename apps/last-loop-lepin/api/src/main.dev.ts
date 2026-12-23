import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { listRecordedAccountEmails } from '@borso/shared/account-handling/recorded-account-email';
import { createApp } from './app';
import {
  REGISTRATION_SWEEP_INTERVAL_MINUTES,
  REGISTRATION_SWEEP_JOB,
} from './helpers/lambda-event/lambda-event.core';
import { runInWideEvent } from './helpers/observability/wide-event.adapter';
import { sweepRegistrations } from './registration/registration-sweep.service';

const DEFAULT_PORT = 3001;
const MILLISECONDS_PER_MINUTE = 60_000;
const RECORDED_ACCOUNT_EMAILS_PATH = '/api/dev/account-emails';

/**
 * @Blueprint api-dev-entrypoint
 * @BlueprintName API Development Entrypoint
 * @BlueprintUsage Use for the local server of an API whose deployed form is a Lambda, so both start from the same composition root.
 * @BlueprintDescription Imports the same `createApp` the Lambda entrypoint uses and hands its `fetch` to a node server on a port the environment may override, so the only difference between running locally and running deployed is the adapter, not the routes. A job the deployed stack schedules runs here on a timer at the interval the stack reads from the same constant, so local data reaches the states it reaches in production.
 */
const port = Number(process.env.PORT ?? DEFAULT_PORT);
const app = new Hono()
  .get(RECORDED_ACCOUNT_EMAILS_PATH, (context) => context.json(listRecordedAccountEmails()))
  .route('/', createApp());

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`last-loop-lepin api listening on http://localhost:${info.port}`);
});

async function runScheduledSweep(): Promise<void> {
  try {
    await runInWideEvent(
      { 'event.kind': 'scheduled', 'scheduled.job': REGISTRATION_SWEEP_JOB },
      () => sweepRegistrations(new Date()),
    );
  } catch (error) {
    console.error('registration sweep failed, retrying at the next interval', error);
  }
}

setInterval(() => {
  void runScheduledSweep();
}, REGISTRATION_SWEEP_INTERVAL_MINUTES * MILLISECONDS_PER_MINUTE);
