// The Manifest `trickortest.manifest.json` and its copy (agent-guard Requirement 2.1). Imports
// only `zod`.
import { z } from "zod";

/**
 * Maps each locked path, relative to the Lock_Root, to the SHA-256 of its content. The one
 * synthetic key `<project>/package.json#scripts.test` holds the hash of that field's value.
 */
export const manifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  entries: z.record(
    z.string().min(1),
    z.string().regex(/^[0-9a-f]{64}$/, "expected a SHA-256 of 64 lowercase hex characters"),
  ),
});

export type Manifest = z.infer<typeof manifestSchema>;
