# Invariants of pragma, in `api/src/audience`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Audience suggestion

- A suggestion is a song picked from a search result, never free text, so the
  room cannot put words on the band's screen that nobody checked.

Held by: `api/src/audience/audience.controller.test.ts` › refuses a suggestion body carrying free text beside the picked result

- A suggested track the catalogue already holds resolves to that song. An
  unknown one joins the catalogue as an idea.

Held by: `api/src/audience/audience.controller.test.ts` › resolves a suggestion naming a catalogue song onto that song, adding none
Held by: `api/src/audience/audience.controller.test.ts` › imports a suggestion naming an unknown track as one idea carrying the provider columns

- Two people suggesting the same unknown track at the same moment add one song.

Held by: `api/src/audience/audience.controller.test.ts` › imports one song when two audience members suggest the same unknown track at the same moment

- A song the band already planned for tonight is refused, because the band
  plays it anyway.

Held by: `api/src/audience/audience.controller.test.ts` › refuses a suggestion naming a song the band already planned for tonight

- A suggestion belongs to the concert, never to a setlist.

Held by: `api/src/audience/audience.schema.test.ts` › carry no setlist identifier, because a round anchors on the concert

## Ballot

- A ballot is a random token the server mints, not a person. A token the
  server never minted counts as no ballot.

Held by: `api/src/audience/ballot-token.utils.test.ts` › reads two different byte sequences back as two different ballots
Held by: `api/src/audience/ballot-token.utils.test.ts` › answers nothing when the header carries a token this server never minted

- A visitor at a second concert holds a second ballot.

Held by: `site/src/lib/ballot-token.adapter.test.ts` › is keyed by concert, so a visitor at a second concert is a second ballot

- One ballot votes at most once per song in a round.

Held by: `api/src/audience/audience.schema.test.ts` › identify a vote by the round, the ballot and the song, so one ballot votes once per song
Held by: `api/src/audience/audience.controller.test.ts` › takes one vote per song per ballot, and refuses a song outside the pool

## Voting round

- A round closes thirty seconds after it opens.

Held by: `api/src/audience/round.core.test.ts` › closes thirty seconds after it opened

- Rounds belong to concerts, never to a practice. A concert runs one round at
  a time, even when two are asked for at the same moment.

Held by: `api/src/audience/audience.controller.test.ts` › refuses a round on a practice, because rounds belong to concerts
Held by: `api/src/audience/audience.controller.test.ts` › refuses a second round while one is running on that concert
Held by: `api/src/audience/audience.controller.test.ts` › opens one round when two are asked for on the same concert at the same moment

- Settling a round a second time changes nothing.

Held by: `api/src/audience/round.core.test.ts` › answers already-settled the second time, so a settlement that runs twice changes nothing

- The song with the most votes wins. A tie goes to the song whose latest vote
  came earliest.

Held by: `api/src/audience/round.core.test.ts` › gives the win to the song with the most surviving votes
Held by: `api/src/audience/round.core.test.ts` › breaks a tie on the song whose latest surviving vote is the earliest

- A round nobody voted in names no winner, so another round may open.

Held by: `api/src/audience/round.core.test.ts` › is blank when the room cast nothing
Held by: `api/src/audience/round.core.test.ts` › closes a blank round without naming a winner, so another round may open
