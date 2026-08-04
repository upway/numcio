import { describe, expect, it } from "vitest";

import { practiceSetSubtitle } from "@/lib/practice/set-subtitle";

describe("practiceSetSubtitle", () => {
  it("formats Numbers up to N from max_operand", () => {
    expect(practiceSetSubtitle(10)).toBe("Numbers up to 10");
    expect(practiceSetSubtitle(20)).toBe("Numbers up to 20");
    expect(practiceSetSubtitle(100)).toBe("Numbers up to 100");
  });
});
