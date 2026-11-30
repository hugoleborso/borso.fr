// @FollowsBlueprint database-schema-barrel
export {
  avatarClaimTable,
  bidTable,
  gameTable,
  joinCodeClaimTable,
  playerTable,
  roundResultTable,
  seatClaimTable,
} from '../games/games.schema';
export { socketConnectionTable } from '../realtime/realtime.schema';
