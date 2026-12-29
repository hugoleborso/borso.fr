<!-- The body of a pull request to stryker-mutator/stryker-js. Not sent: the operator decides. -->

# perf(instrumenter): count mutant hits in a Map

Under `coverageAnalysis: "perTest"`, the coverage helper counts the hits of each
test in a plain object keyed by mutant id. V8 stores integer keys in an array
while they are dense, and in a dictionary once the first key is far from zero.
The jump falls between 1,000 and 1,100. A test of a file instrumented late in a
large project therefore pays about three times more per hit than the same test
when that file is mutated alone, and can pass its timeout in the initial test
run of the project only.

The counter is now a `Map`, whose cost does not depend on the id. The Vitest
runner turns the maps back into objects before it reports the coverage, because
the report is an object.

CPU time of one scan of a 2,000 by 1,500 canvas through an instrumented file,
Node 24.24.0, lowest of six:

| Counter | First mutant id | CPU time |
| --- | --- | --- |
| Object | 0 | 1.9 s |
| Object | 1,000 | 1.9 s |
| Object | 1,100 | 6.7 s |
| Object | 14,000 | 5.8 s |
| Map | 14,000 | 2.0 s |

This change covers `@stryker-mutator/vitest-runner` only. The other runners read
the same object and need the same conversion before it can be merged.
