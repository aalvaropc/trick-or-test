// The Result union of the Lock. The Lock has its own, so that no Entry_Point imports the mutant
// engine's core/result.ts, which is not a module of the Lock (agent-guard Requirement 12.1).

export type Result<T, E = string> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
