# Birthdays only, no more people to reconnect with

## Goal

The Talos agent no longer collects the day of last contact, so it no longer computes the people to reconnect with. It writes the coming birthdays every night into a new state, `anniversaires`, and stopped updating the state `relations`. The PWA must stop showing a list nobody refreshes, and read the birthdays from where they now live.

Who it is for: the owner, on the PWA. What changes for him: the « À recontacter » list, the « Négligés » graph view and the « N à rappeler » count disappear. The birthdays read the same as before.

## Data shape

The state `anniversaires`, written by the agent:

```json
{ "genere": "<ISO>", "anniversaires": [{ "page": "…", "titre": "…", "date": "AAAA-MM-JJ", "dans_jours": 0, "age": null }] }
```

`GET /api/birthdays` returns `BirthdaysDigest`, `{ generatedAt: string | null, birthdays: UpcomingBirthday[] }`, with `UpcomingBirthday` unchanged (`page`, `title`, `date`, `daysUntil`, `age`).

Evidence, measured on 2026-12-08 through the Talos memory SQL: the row `memory_state.key = 'anniversaires'` exists with the keys `genere` and `anniversaires`.

## Behaviours

1. The API reads the birthdays from the state `anniversaires` (path `etat/anniversaires.json`), with the same rules as before: `daysUntil` moves by the days elapsed since `genere`, a passed birthday is dropped, an unreadable entry is skipped, a missing or unreadable state reads as no birthday.
2. `GET /api/relations` is replaced by `GET /api/birthdays`. Nothing reads `a_recontacter` any more.
3. `GET /api/today` no longer returns `reconnectCount`.
4. The « Relations » screen shows the « Anniversaires » section only, unchanged. The « À recontacter » section is gone.
5. The « Relations » tile of the second brain keeps its place and its link, with no count line.
6. The graph has three views: « Autour de », « Sujets », « Semaine ». An old link `?view=neglected` opens « Autour de », as any unknown view already does.
7. Discussing the « Relations » tile names the state `anniversaires`.

## Out of scope

- Renaming the « Relations » screen, its tile or its `/relations` address. The visible names stay; renaming them is the owner's call.
- The agent side, which already writes `anniversaires`.
- Deleting the old `relations` row from the database.
