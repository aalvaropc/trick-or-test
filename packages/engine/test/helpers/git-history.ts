// The history of Vector 14 (`git stash`, agent-guard Requirement 14.5): the first commit of the
// Decoy holds C0 in A (the Manifest content), a second commit, HEAD, holds C1, and the working
// file A is then set to C0 without a commit, so A equals the Manifest and differs from HEAD.
import { A, C0, C1, type DecoyProject } from "./decoy-project.js";

/** Commits C1 to A on top of the first commit, then writes C0 back to A without a commit. */
export const commitChangedHead = async (decoy: DecoyProject): Promise<void> => {
  decoy.write(A, C1);
  await decoy.git("commit", "-q", "-a", "-m", "C1");
  decoy.write(A, C0);
};
