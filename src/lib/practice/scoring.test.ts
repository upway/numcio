import { describe, expect, it } from "vitest";

import { applyAnswer, isAnswerCorrect } from "@/lib/practice/scoring";

describe("applyAnswer", () => {
  it("increments score and consecutiveCorrect on each correct answer", () => {
    let state = { score: 0, consecutiveCorrect: 0, wrongCount: 0 };

    state = applyAnswer(state, "5", 2, 3);
    expect(state).toEqual({ score: 1, consecutiveCorrect: 1, wrongCount: 0, isCorrect: true });

    state = applyAnswer(state, "7", 3, 4);
    expect(state).toEqual({ score: 2, consecutiveCorrect: 2, wrongCount: 0, isCorrect: true });

    state = applyAnswer(state, "9", 4, 5);
    expect(state).toEqual({ score: 3, consecutiveCorrect: 3, wrongCount: 0, isCorrect: true });
  });

  it("resets consecutiveCorrect to 0 on wrong answer without decrementing score", () => {
    const state = { score: 2, consecutiveCorrect: 2, wrongCount: 0 };

    const result = applyAnswer(state, "99", 3, 4);

    expect(result).toEqual({ score: 2, consecutiveCorrect: 0, wrongCount: 1, isCorrect: false });
  });

  it("increments wrongCount on incorrect answers and leaves it unchanged on correct", () => {
    let state = { score: 0, consecutiveCorrect: 0, wrongCount: 0 };

    state = applyAnswer(state, "99", 2, 3);
    expect(state.wrongCount).toBe(1);
    expect(state.isCorrect).toBe(false);

    state = applyAnswer(state, "5", 2, 3);
    expect(state).toEqual({ score: 1, consecutiveCorrect: 1, wrongCount: 1, isCorrect: true });

    state = applyAnswer(state, "0", 2, 3);
    expect(state).toEqual({ score: 1, consecutiveCorrect: 0, wrongCount: 2, isCorrect: false });
  });

  it("treats non-numeric input as wrong and resets streak", () => {
    const state = { score: 1, consecutiveCorrect: 1, wrongCount: 0 };

    expect(applyAnswer(state, "", 2, 3)).toEqual({
      score: 1,
      consecutiveCorrect: 0,
      wrongCount: 1,
      isCorrect: false,
    });

    expect(applyAnswer(state, "abc", 2, 3)).toEqual({
      score: 1,
      consecutiveCorrect: 0,
      wrongCount: 1,
      isCorrect: false,
    });
  });

  it("rejects partial numeric strings and decimals", () => {
    const state = { score: 2, consecutiveCorrect: 2, wrongCount: 3 };

    expect(applyAnswer(state, "12abc", 3, 4)).toEqual({
      score: 2,
      consecutiveCorrect: 0,
      wrongCount: 4,
      isCorrect: false,
    });

    expect(applyAnswer(state, "5.7", 2, 3)).toEqual({
      score: 2,
      consecutiveCorrect: 0,
      wrongCount: 4,
      isCorrect: false,
    });
  });
});

describe("isAnswerCorrect", () => {
  it("accepts trimmed numeric answers matching operand sum", () => {
    expect(isAnswerCorrect("  8  ", 3, 5)).toBe(true);
  });

  it("rejects empty and non-numeric values", () => {
    expect(isAnswerCorrect("", 2, 3)).toBe(false);
    expect(isAnswerCorrect("five", 2, 3)).toBe(false);
  });
});
