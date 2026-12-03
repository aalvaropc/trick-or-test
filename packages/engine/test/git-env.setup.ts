// Setup file of the Vitest project `engine`: it runs before each test file loads.
//
// A git hook (pre-push runs the tests) exports GIT_DIR and the other repository-location variables.
// A test whose git inherits `process.env` would then act on the repository that the hook names
// instead of the one in its working directory. This file removes those variables from
// `process.env`, with the list of `withoutGitLocation`. A test that wants one sets it itself.
import { withoutGitLocation } from "../src/core/git-env.js";

const kept = withoutGitLocation(process.env);
for (const name of Object.keys(process.env)) {
  if (!Object.hasOwn(kept, name)) delete process.env[name];
}
