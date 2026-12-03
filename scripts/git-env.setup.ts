// Setup file of the Vitest project `scripts`: it runs before each test file loads.
//
// A git hook (pre-push runs the tests) exports GIT_DIR and the other repository-location variables.
// Tests that build git repositories under the temporary folder, and spread `process.env` into the
// environment of their git, would then commit into the repository that the hook names. This file
// removes those variables from `process.env`, with the engine's list, so no test file inherits them.
import { withoutGitLocation } from "../packages/engine/dist/core/git-env.js";

const kept = withoutGitLocation(process.env);
for (const name of Object.keys(process.env)) {
  if (!Object.hasOwn(kept, name)) delete process.env[name];
}
