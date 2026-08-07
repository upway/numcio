export interface ScoringState {
  score: number;
  consecutiveCorrect: number;
  wrongCount: number;
}

export type AnswerResult = ScoringState & {
  isCorrect: boolean;
};

export function parseAnswerInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  return Number.parseInt(trimmed, 10);
}

export function isAnswerCorrect(value: string, operandA: number, operandB: number): boolean {
  const parsed = parseAnswerInteger(value);
  return parsed !== null && parsed === operandA + operandB;
}

export function applyAnswer(state: ScoringState, value: string, operandA: number, operandB: number): AnswerResult {
  if (isAnswerCorrect(value, operandA, operandB)) {
    return {
      score: state.score + 1,
      consecutiveCorrect: state.consecutiveCorrect + 1,
      wrongCount: state.wrongCount,
      isCorrect: true,
    };
  }

  return {
    score: state.score,
    consecutiveCorrect: 0,
    wrongCount: state.wrongCount + 1,
    isCorrect: false,
  };
}
