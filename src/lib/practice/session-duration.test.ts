import { describe, expect, it } from "vitest";

import { clampSessionDuration } from "@/lib/practice/session-duration";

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
