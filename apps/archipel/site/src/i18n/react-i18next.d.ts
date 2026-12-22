import type account from './fr/account.json';
import type cities from './fr/cities.json';
import type common from './fr/common.json';
import type game from './fr/game.json';
import type groups from './fr/groups.json';
import type history from './fr/history.json';
import type home from './fr/home.json';
import type lobby from './fr/lobby.json';
import type log from './fr/log.json';
import type replay from './fr/replay.json';
import type rush from './fr/rush.json';
import type sea from './fr/sea.json';

// @FollowsBlueprint i18n-typed-keys
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      common: typeof common;
      home: typeof home;
      lobby: typeof lobby;
      game: typeof game;
      log: typeof log;
      rush: typeof rush;
      sea: typeof sea;
      cities: typeof cities;
      account: typeof account;
      history: typeof history;
      groups: typeof groups;
      replay: typeof replay;
    };
  }
}
