# What the operator asked and corrected around PR #635

Restated in engineering words, with no quote, because the repository is public. One transcript read, the one of the session that shipped the pull request. Times are UTC.

## The ask

- 2027-01-01 20:09: the Skull King score counter has to count the cards of the expansion too. He named the 8 that is worth 5 more points, and the 0/14 cards.

## Answers during the spec

- 20:11: a switch on the home screen says that the table plays with the expansion.
- 20:12: any number of players, and the application works out how many rounds the deck allows. He chose neither of the limits proposed, eight or nine players.
- 20:12: ten rounds even when the deck runs short, as the rulebook says. The session had read his previous answer as a game that stops earlier.
- 20:14: the switch sits left of the button that starts the game, chosen on a mockup.
- 20:15: success is one finished game with the expansion within 30 days.
- 22:42: the go, up to production.

## Corrections

None. He wrote nothing between the go and the merge.

## Facts only that session holds

- The technical validation ran nine times and the visual one twice. `ls docs/features/skull-king/expansion-cards/validation` lists them. Four technical runs and one visual run failed. One technical run failed on a false reason in a commit message alone.
- `feature-pipeline` resumed past the technical review after fixes made by hand. The session edited `state.json` twice so that the review ran again.
- The first round protected each cell against a concurrent write. A race across two cells was left, because the tricks of a made bid are read from the bid. A later review found it.
- The home screen held sideways was cut in Safari on the iPhone simulator, and `pnpm screens` passed at 667x375. Home took 352 px in production before this change and 372 px with it, and Safari sideways leaves about 339 px.
- The iPhone check ran after both validations. Its defect caused a new fix, a new review, a new run of CI and a second simulator run.
- The session wrote that the code field was too narrow under 600 px without measuring it. A review measured that it fits from 568 px.
- A direct POST from Python to the preview got a 403 from CloudFront. The game was created through the screen instead.
- The merge was refused because a hook had written friction lines to the tracked log after the last commit. The lines were committed, and CI ran again for them.
- The friction log is `docs/kaizen/claude/focused-thompson-del30v.md`.
