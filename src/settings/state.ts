import type { SettingValue } from "./contracts";

const STORAGE_KEY = "quanlinx.settings.v1";

interface SettingsSnapshot {
  version: 1;
  /** Composite keys isolate installation, company, user and application namespaces. */
  values: Record<string, SettingValue>;
}

export function installationKey(applicationId: string, fieldId: string): string {
  return `i:${applicationId}:${fieldId}`;
}

export function companyKey(companyId: string, applicationId: string, fieldId: string): string {
  return `c:${companyId}:${applicationId}:${fieldId}`;
}

export function userKey(companyId: string, userId: string, applicationId: string, fieldId: string): string {
  return `u:${companyId}:${userId}:${applicationId}:${fieldId}`;
}

function emptySnapshot(): SettingsSnapshot {
  return { version: 1, values: {} };
}

function loadSnapshot(): SettingsSnapshot {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return emptySnapshot();
    const parsed = JSON.parse(stored) as Partial<SettingsSnapshot>;
    if (parsed.version !== 1 || !parsed.values || typeof parsed.values !== "object") return emptySnapshot();
    const values: Record<string, SettingValue> = {};
    for (const [key, value] of Object.entries(parsed.values)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" ||
          value === null || (Array.isArray(value) && value.every((item) => typeof item === "string"))) {
        values[key] = value as SettingValue;
      }
    }
    return { version: 1, values };
  } catch {
    // Malformed or unavailable storage falls back to a clean in-memory snapshot.
    return emptySnapshot();
  }
}

let snapshot = loadSnapshot();

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Mock persistence is optional; in-memory values still work.
  }
}

export function readStoredSettingValues(): Record<string, SettingValue> {
  return { ...snapshot.values };
}

export function writeSettingValues(updates: Record<string, SettingValue>, removals: string[] = []) {
  for (const [key, value] of Object.entries(updates)) {
    if (value === null) delete snapshot.values[key];
    else snapshot.values[key] = Array.isArray(value) ? [...value] : value;
  }
  for (const key of removals) delete snapshot.values[key];
  persist();
}

export function resetStoredSettingValues() {
  snapshot = emptySnapshot();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore unavailable storage; the in-memory snapshot has already been reset.
  }
}
