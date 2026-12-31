<!-- The body of a pull request to vitest-dev/vitest. Not sent: the operator decides. -->

# feat: let a repository load a module in every Vitest process

A repository that keeps its tests off the network has to say so in each
configuration. A run started with another `--config`, an inline project without
`extends`, or `startVitest` called by a tool such as Stryker escapes it.

`test.execArgv: ['--import=…']` reaches the workers of one project alone. It
reaches neither the main process, which runs `globalSetup`, nor a configuration
that does not write it.

The patch we carry imports one module of our repository as the first line of
`dist/path.js`, which the main process and the four pools all load. The change
proposed is a field of the root `package.json`, such as `vitest.preload`, read
before the configuration and loaded in the main process and in each worker.
