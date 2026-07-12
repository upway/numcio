import { describe, expect, it } from "vitest";

import { LAUNCH_RATIO, LAND_RATIO, getRocketPhase } from "@/lib/practice/rocket-phases";

describe("getRocketPhase", () => {
  const durationSeconds = 300;
  const launchEnd = durationSeconds * LAUNCH_RATIO;
  const landStart = durationSeconds * (1 - LAND_RATIO);

  it("returns launch during the first ~5% of session", () => {
    expect(getRocketPhase(0, durationSeconds)).toBe("launch");
    expect(getRocketPhase(launchEnd - 0.01, durationSeconds)).toBe("launch");
  });

  it("returns fly between launch end and land start", () => {
    expect(getRocketPhase(launchEnd, durationSeconds)).toBe("fly");
    expect(getRocketPhase((launchEnd + landStart) / 2, durationSeconds)).toBe("fly");
    expect(getRocketPhase(landStart - 0.01, durationSeconds)).toBe("fly");
  });

  it("returns land during the final ~10% of session", () => {
    expect(getRocketPhase(landStart, durationSeconds)).toBe("land");
    expect(getRocketPhase(durationSeconds, durationSeconds)).toBe("land");
  });

  it("defaults to launch when duration is non-positive", () => {
    expect(getRocketPhase(10, 0)).toBe("launch");
    expect(getRocketPhase(10, -5)).toBe("launch");
  });
});
