import { describe, expect, it } from "vitest";
import { answerInputFocusPolicy, type AnswerInputFocusEvent } from "@/lib/practice/answer-input-focus";

describe("answerInputFocusPolicy", () => {
  const focusEvents: AnswerInputFocusEvent[] = ["session-mount", "after-submit", "wrong-feedback-cleared"];

  it("never requests focus on blur", () => {
    expect(answerInputFocusPolicy({ isActive: true, feedback: null, event: "blur" }).shouldFocus).toBe(false);
  });

  it("never requests focus when inactive", () => {
    for (const event of [...focusEvents, "blur"] as AnswerInputFocusEvent[]) {
      expect(answerInputFocusPolicy({ isActive: false, feedback: null, event }).shouldFocus).toBe(false);
    }
  });

  it.each(focusEvents)("requests focus for %s when active", (event) => {
    expect(answerInputFocusPolicy({ isActive: true, feedback: null, event }).shouldFocus).toBe(true);
  });

  it("sets readOnly when feedback is present", () => {
    expect(answerInputFocusPolicy({ isActive: true, feedback: "wrong", event: "blur" }).readOnly).toBe(true);
    expect(answerInputFocusPolicy({ isActive: true, feedback: "correct", event: "blur" }).readOnly).toBe(true);
  });

  it("clears readOnly when feedback is null", () => {
    expect(answerInputFocusPolicy({ isActive: true, feedback: null, event: "session-mount" }).readOnly).toBe(false);
  });
});
