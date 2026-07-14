import { describe, expect, it } from "vitest";

import { clampSessionDuration, computeSessionDuration } from "@/lib/practice/session-duration";

describe("clampSessionDuration", () => {
  const maxSeconds = 300;

  it("clamps 0 elapsed seconds to minimum of 1", () => {
    expect(clampSessionDuration(0, maxSeconds)).toBe(1);
  });

  it("clamps negative elapsed seconds to minimum of 1", () => {
    expect(clampSessionDuration(-10, maxSeconds)).toBe(1);
  });

  it("clamps values above max to max", () => {
    expect(clampSessionDuration(500, maxSeconds)).toBe(300);
  });

  it("passes through values within [1, max]", () => {
    expect(clampSessionDuration(1, maxSeconds)).toBe(1);
    expect(clampSessionDuration(150, maxSeconds)).toBe(150);
    expect(clampSessionDuration(300, maxSeconds)).toBe(300);
  });
});

describe("computeSessionDuration", () => {
  const maxSeconds = 300;
  const startedAtMs = 1_000;

  it("returns partial elapsed seconds for early stop (90s)", () => {
    const nowMs = startedAtMs + 90_000;
    expect(Math.floor((nowMs - startedAtMs) / 1000)).toBe(90);
    expect(computeSessionDuration(startedAtMs, nowMs, maxSeconds)).toBe(90);
  });

  it("returns 1 second for 1s elapsed", () => {
    const nowMs = startedAtMs + 1_000;
    expect(computeSessionDuration(startedAtMs, nowMs, maxSeconds)).toBe(1);
  });

  it("clamps same-tick elapsed (0ms) to minimum of 1", () => {
    expect(computeSessionDuration(startedAtMs, startedAtMs, maxSeconds)).toBe(1);
  });

  it("clamps elapsed above max to max (301s → 300)", () => {
    const nowMs = startedAtMs + 301_000;
    expect(Math.floor((nowMs - startedAtMs) / 1000)).toBe(301);
    expect(computeSessionDuration(startedAtMs, nowMs, maxSeconds)).toBe(300);
  });
});
