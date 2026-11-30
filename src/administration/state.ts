import type { AdministrationSnapshot } from "./contracts";
import { seedAdministrationSnapshot } from "./metadata";
import { parseAdministrationSnapshot } from "./schema";

export const ADMINISTRATION_STORAGE_KEY = "quanlinx.administration.v1";

function loadSnapshot(): AdministrationSnapshot {
  try {
    const stored = window.localStorage.getItem(ADMINISTRATION_STORAGE_KEY);
    if (!stored) return seedAdministrationSnapshot();
    return parseAdministrationSnapshot(JSON.parse(stored));
  } catch {
    return seedAdministrationSnapshot();
  }
}

let snapshot = loadSnapshot();

export function getAdministrationSnapshot(): AdministrationSnapshot {
  return snapshot;
}

export function setAdministrationSnapshot(next: AdministrationSnapshot): AdministrationSnapshot {
  snapshot = parseAdministrationSnapshot(next);
  try {
    window.localStorage.setItem(ADMINISTRATION_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Browser storage can be unavailable; the in-memory snapshot still works for the demo.
  }
  return snapshot;
}

export function mutateAdministrationSnapshot(mutate: (current: AdministrationSnapshot) => AdministrationSnapshot): AdministrationSnapshot {
  return setAdministrationSnapshot(mutate(snapshot));
}

export function resetAdministrationState(): AdministrationSnapshot {
  try {
    window.localStorage.removeItem(ADMINISTRATION_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions; in-memory state is reset below.
  }
  snapshot = seedAdministrationSnapshot();
  return snapshot;
}
