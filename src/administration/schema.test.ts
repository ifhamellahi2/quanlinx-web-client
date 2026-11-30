import { beforeEach, describe, expect, it, vi } from "vitest";
import { administrationCatalog, seedAdministrationSnapshot } from "./metadata";
import { parseAdministrationCatalog, parseAdministrationSnapshot } from "./schema";
import {
  ADMINISTRATION_STORAGE_KEY, getAdministrationSnapshot, resetAdministrationState, setAdministrationSnapshot,
} from "./state";

beforeEach(() => {
  window.localStorage.clear();
  resetAdministrationState();
});

describe("administration metadata and persistence", () => {
  it("accepts the validated catalog and snapshot", () => {
    expect(parseAdministrationCatalog(administrationCatalog).navigation).toHaveLength(9);
    expect(parseAdministrationSnapshot(seedAdministrationSnapshot()).version).toBe(1);
  });

  it("rejects duplicate navigation ids, malformed conditions and outdated snapshots", () => {
    expect(() => parseAdministrationCatalog({
      ...administrationCatalog,
      navigation: [administrationCatalog.navigation[0], administrationCatalog.navigation[0]],
    })).toThrow(/duplicate navigation id/);
    expect(() => parseAdministrationSnapshot({
      ...seedAdministrationSnapshot(),
      recordRules: [{ ...seedAdministrationSnapshot().recordRules[0], condition: { kind: "field", field: "state", operator: "execute", value: "x" } }],
    })).toThrow(/Invalid administration data/);
    expect(() => parseAdministrationSnapshot({ ...seedAdministrationSnapshot(), version: 2 })).toThrow();
  });

  it("recovers from malformed or wrong-version browser storage", async () => {
    window.localStorage.setItem(ADMINISTRATION_STORAGE_KEY, "{not json");
    vi.resetModules();
    const malformed = await import("./state");
    expect(malformed.getAdministrationSnapshot().version).toBe(1);
    window.localStorage.setItem(ADMINISTRATION_STORAGE_KEY, JSON.stringify({ ...seedAdministrationSnapshot(), version: 2 }));
    vi.resetModules();
    const outdated = await import("./state");
    expect(outdated.getAdministrationSnapshot().users.length).toBeGreaterThan(10);
  });

  it("persists versioned changes and clears them on reset", () => {
    const snapshot = seedAdministrationSnapshot();
    snapshot.users[0].jobTitle = "Changed in test";
    setAdministrationSnapshot(snapshot);
    expect(JSON.parse(window.localStorage.getItem(ADMINISTRATION_STORAGE_KEY) ?? "{}").version).toBe(1);
    expect(getAdministrationSnapshot().users[0].jobTitle).toBe("Changed in test");
    resetAdministrationState();
    expect(window.localStorage.getItem(ADMINISTRATION_STORAGE_KEY)).toBeNull();
    expect(getAdministrationSnapshot().users[0].jobTitle).not.toBe("Changed in test");
  });
});
