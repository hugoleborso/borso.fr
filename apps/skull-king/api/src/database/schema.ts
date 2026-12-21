// @FollowsBlueprint database-schema-barrel
export {
  authAccountTable,
  authPasskeyTable,
  authSessionTable,
  authSigningSecretTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
export {
  accountTable,
  appSecretTable,
  authUserTable,
  passkeyTable,
  webauthnChallengeTable,
} from '../accounts/accounts.schema';
export {
  accountGameTable,
  gameTable,
  joinCodeClaimTable,
  playerTable,
  roundEntryTable,
  roundTable,
} from '../games/games.schema';
export { socketConnectionTable } from '../realtime/realtime.schema';
