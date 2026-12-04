import { userInfo } from "node:os";

/**
 * The account name of this machine, which `scrub` replaces by `<user>` (lock-experiment 2.8).
 * Undefined when the system has no entry for the process's user.
 */
export function accountName(): string | undefined {
  try {
    return userInfo().username || undefined;
  } catch {
    return undefined;
  }
}
