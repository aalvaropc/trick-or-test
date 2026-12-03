// The Lock_Config `trickortest.lock.json` (agent-guard Requirement 1.1). Imports only `zod`.
import { z } from "zod";

/** One Lock_Project. `testFolders` defaults to `["test"]` and `files` to `[]` (Requirement 1.1). */
export const lockProjectSchema = z.strictObject({
  path: z.string().min(1),
  testFolders: z.array(z.string().min(1)).default(["test"]),
  files: z.array(z.string().min(1)).default([]),
});

export const lockConfigSchema = z.strictObject({
  schemaVersion: z.literal(1),
  projects: z.array(lockProjectSchema),
});

export type LockProject = z.infer<typeof lockProjectSchema>;
export type LockConfig = z.infer<typeof lockConfigSchema>;
