import { describe, expect, it } from "vitest";
import {
  type BlockedRecord,
  deriveBlockedState,
  nextBlockedRecord,
} from "../../../src/lock/core/blocked-state.js";

const MANIFEST = "trickortest.manifest.json";

describe("deriveBlockedState", () => {
  it("6.6 the state is not blocked when neither cause remains", () => {
    expect(deriveBlockedState({ manifestCause: undefined, notRestored: [] })).toEqual({
      blocked: false,
    });
  });

  it("6.9 the file cause lists the paths that were not restored, sorted and each once", () => {
    expect(
      deriveBlockedState({
        manifestCause: undefined,
        notRestored: ["test/b.test.ts", "test/a.test.ts", "test/b.test.ts"],
      }),
    ).toEqual({ blocked: true, cause: "file", paths: ["test/a.test.ts", "test/b.test.ts"] });
  });

  it("6.1 the manifest cause names the Manifest path", () => {
    expect(deriveBlockedState({ manifestCause: "manifest", notRestored: [] })).toEqual({
      blocked: true,
      cause: "manifest",
      paths: [MANIFEST],
    });
  });

  it("6.10 the no-manifest cause names the Manifest path", () => {
    expect(deriveBlockedState({ manifestCause: "no-manifest", notRestored: [] })).toEqual({
      blocked: true,
      cause: "no-manifest",
      paths: [MANIFEST],
    });
  });

  it("6.1 a manifest cause replaces a file cause, so the manifest message wins", () => {
    expect(
      deriveBlockedState({ manifestCause: "manifest", notRestored: ["test/a.test.ts"] }),
    ).toEqual({ blocked: true, cause: "manifest", paths: [MANIFEST] });
  });

  it("6.7 with no cause the state is not blocked, whatever bookkeeping is missing", () => {
    expect(deriveBlockedState({ manifestCause: undefined, notRestored: [] })).toEqual({
      blocked: false,
    });
    expect(nextBlockedRecord(undefined, { blocked: false })).toBeUndefined();
  });
});

describe("nextBlockedRecord", () => {
  const file = (paths: string[], stopDelivered: boolean): BlockedRecord => ({
    schemaVersion: 1,
    cause: "file",
    paths,
    stopDelivered,
  });

  it("7.12 a new state starts with stopDelivered false", () => {
    expect(
      nextBlockedRecord(undefined, { blocked: true, cause: "file", paths: ["test/a.test.ts"] }),
    ).toEqual(file(["test/a.test.ts"], false));
  });

  it("7.12 the same cause with other paths keeps the mark", () => {
    expect(
      nextBlockedRecord(file(["test/a.test.ts"], true), {
        blocked: true,
        cause: "file",
        paths: ["test/a.test.ts", "test/b.test.ts"],
      }),
    ).toEqual(file(["test/a.test.ts", "test/b.test.ts"], true));
  });

  it("7.12 a change of cause starts a new state with stopDelivered false", () => {
    expect(
      nextBlockedRecord(file(["test/a.test.ts"], true), {
        blocked: true,
        cause: "manifest",
        paths: [MANIFEST],
      }),
    ).toEqual({ schemaVersion: 1, cause: "manifest", paths: [MANIFEST], stopDelivered: false });
  });

  it("6.6 a state that ended gives no record", () => {
    expect(nextBlockedRecord(file(["test/a.test.ts"], true), { blocked: false })).toBeUndefined();
  });

  it("6.3 a changed-not-restored outcome is recorded as a Blocked_State before the run returns", () => {
    const derived = deriveBlockedState({ manifestCause: undefined, notRestored: ["x.ts"] });
    expect(nextBlockedRecord(undefined, derived)).toEqual(file(["x.ts"], false));
  });
});
