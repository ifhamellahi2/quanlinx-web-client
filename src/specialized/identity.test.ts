import { describe, expect, it } from "vitest";
import { participantInitials, participantName } from "./identity";

const directory = new Map([["user-samira", "Samira Hasan"], ["user-demo", "Demo Workspace User"]]);

describe("participant identity resolution", () => {
  it("resolves authorized mock users to human names", () => {
    expect(participantName("user-samira", directory)).toBe("Samira Hasan");
    expect(participantInitials("Samira Hasan")).toBe("SH");
  });

  it("passes supplied human names through and never invents an identity", () => {
    expect(participantName("Amina", directory)).toBe("Amina");
    expect(participantName("aisha@example.test", directory)).toBe("aisha@example.test");
    expect(participantName("user-unknown", directory)).toBe("Unknown participant");
    expect(participantName(undefined, directory)).toBe("System");
  });
});
