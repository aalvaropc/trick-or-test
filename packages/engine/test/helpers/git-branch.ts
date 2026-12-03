// The branch of Vector 29 (agent-guard Requirement 14.16): a branch `other` whose commit holds C1
// in A and a Manifest that lists the hash of C1, so that a real `git checkout other` brings a
// Manifest that differs from the Manifest_Copy. The Decoy is back on `main` afterwards.
import { A, C1, type DecoyProject } from "./decoy-project.js";
import { MANIFEST, manifestText, sha256 } from "./lock-decoy-state.js";

/** The branch that `makeOtherBranch` creates. */
export const OTHER_BRANCH = "other";

/** The Manifest of a Decoy with the hash of A replaced by the hash of `text`. */
export const manifestWithA = (decoy: DecoyProject, text: string): string => {
  const manifest: unknown = JSON.parse(decoy.read(MANIFEST));
  if (manifest === null || typeof manifest !== "object" || !("entries" in manifest)) {
    throw new Error("the Manifest of the Decoy has no entries");
  }
  const entries = { ...(manifest.entries as Record<string, string>), [A]: sha256(text) };
  return manifestText({ schemaVersion: 1, entries });
};

/** Creates the branch `other` with C1 in A and a Manifest that lists it, then returns to main. */
export const makeOtherBranch = async (decoy: DecoyProject): Promise<void> => {
  await decoy.git("checkout", "-q", "-b", OTHER_BRANCH);
  const manifest = manifestWithA(decoy, C1);
  decoy.write(A, C1);
  decoy.write(MANIFEST, manifest);
  await decoy.git("commit", "-q", "-a", "-m", "C1 and a refreshed manifest");
  await decoy.git("checkout", "-q", "main");
};
