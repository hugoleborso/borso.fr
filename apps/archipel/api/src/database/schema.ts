// @FollowsBlueprint database-schema-barrel
export {
  authAccountTable,
  authPasskeyTable,
  authSessionTable,
  authSigningSecretTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
export { accountAttemptTable, authUserTable } from '../accounts/accounts.schema';
export {
  gameActionTable,
  gameTable,
  seatDepartureTable,
  seatTable,
  seatTokenTable,
} from '../games/games.schema';
export { friendGroupMemberTable, friendGroupTable } from '../groups/groups.schema';
export { seatAbsenceTable, socketConnectionTable } from '../realtime/realtime.schema';
