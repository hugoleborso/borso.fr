# Talos MCP discovers its context on demand

## Goal

The voice model that talks to Talos through the claude.ai connector starts small and loads each part of the memory only when the conversation needs it.
On 2026-11-30 `activate_talos` answered about 98,000 characters (measured by the operator): four documents, then the whole startup context at 80,000 bytes, including an index of 180 entities.
The operator decided that the activation carries only the voice instructions, the people closest to him and the list of what can be loaded.

The smallest change that meets it: shrink `activate_talos`, and give `get_startup_context` a required `section` so each part of the context loads alone. The tool count stays at eighteen.

## Who it is for

- The operator, talking to Talos in voice on claude.ai. A shorter activation is faster to read and leaves room for the conversation.
- The voice model. It reads in `talos/vocal` how to discover the context, and the activation names the exact tool and input for each part.

## Behaviours

1. `activate_talos` answers:
   - `documents`: the document `talos/vocal` alone, and `missing: ["talos/vocal"]` when it is absent.
   - `closePeople`: one line per entity whose slug starts with `second-brain/personnes/`, not archived, with closeness 5 or 4, closest first then by name. A line is `<title> (p<closeness>, <slug>) : <who>`, where `<who>` is the first sentence of the summary, its `(src: …)` references removed, each `[[a/b/c]]` link shortened to `c`, cut at 120 characters followed by `…`. No summary gives the line without ` : <who>`.
   - `loadable`: one item `{ what, tool, input? }` per part that can be loaded, in this order: each section of `get_startup_context`, `talos/claude-md` and `talos/regles` through `read_document`, each document under `preferences/` through `read_document`, and the skills through `list_skills`, the one item without `input`.
   It never loads a skill body and writes nothing.
2. `get_startup_context` takes a required `section` among `focus`, `personal_todos`, `work_todos`, `open_commitments`, `week`, `sources`, `recent_events`, and answers `{ markdown }` holding that section alone:
   - `focus`: the focus items, as in the startup context.
   - `personal_todos` and `work_todos`: the open todos of that list, each with its id, so `complete_todo` can close one.
   - `open_commitments`: the open commitments, as in the startup context.
   - `week`: the `markdown` of the state `semaine`, or its JSON when it has none, or a line saying it is absent.
   - `sources`: the states `cursors` and `last_scan`, as in the startup context.
   - `recent_events`: the last 30 memory events, as in the startup context.
3. `GET /api/agent/context` answers exactly what it answered before. Claude Code sessions read it through `scripts/contexte_depart.py`.

## Evidence

- Measured on production on 2026-11-30 through `query_memory_sql`: 22 people at closeness 4 or 5, 12 documents under `preferences/`, `talos/vocal` at 1,003 characters.
- `tool-budget.test.ts` pins the activation under 5,000 characters on the seeded fixture. The production size is measured after the change and reported in the pull request.

## Out of scope

- The content of `talos/vocal`. The Talos session updates it with the names this change ships.
- The index of entities. `search_memory` and `read_page` already find a page by words or slug.
- `GET /api/agent/context` and its `budget`.
