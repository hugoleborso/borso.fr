/**
 * @Blueprint database-schema-barrel
 * @BlueprintName Database Schema Barrel
 * @BlueprintUsage Use for the one module the migration tool reads, so every table is named in a single place while each declaration stays inside the slice that owns it.
 * @BlueprintDescription Re-exports the tables from the slice schemas and nothing else, which is the single namespace `drizzle-kit` reads to diff the database, so a new table becomes visible to migrations by adding one export line rather than by moving the declaration out of its slice.
 */
export {
  authAccountTable,
  authSessionTable,
  authSigningSecretTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
export {
  accountSessionsTable,
  accountsTable,
  authUserTable,
  passwordCredentialsTable,
  passwordResetRequestsTable,
  passwordSignInFailuresTable,
} from '../auth/auth.schema';
export { editionSettingsTable } from '../edition/edition-settings.schema';
export { editionsTable } from '../edition/edition.schema';
export {
  followsTable,
  notificationDeliveriesTable,
  pushSubscriptionsTable,
  vapidKeyPairTable,
} from '../notifications/notifications.schema';
export { stationPassagesTable } from '../passage/passage.schema';
export {
  loopPunchClaimsTable,
  loopPunchesTable,
  manualDidNotFinishesTable,
} from '../punch/punch.schema';
export {
  editionParticipantClaimsTable,
  paymentReferenceClaimsTable,
  shotgunRequestsTable,
  teamMembersTable,
  teamsTable,
  waiverAcceptancesTable,
} from '../registration/registration.schema';
export { runnerBibClaimsTable, runnersTable } from '../runner/runner.schema';
